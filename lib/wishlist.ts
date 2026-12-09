import crypto from "crypto";
import mongoose from "mongoose";
import { connectDB } from "./db.ts";
import { Wishlist, type IWishlist, type IWishlistItem } from "../models/Wishlist.ts";
import { Product } from "../models/Product.ts";
import { Variant } from "../models/Variant.ts";
import { Brand } from "../models/Brand.ts";
import { Category } from "../models/Category.ts";
import { getActiveCampaigns, resolvePrice } from "./pricing.ts";
import { getColorHex } from "./collections.ts";
import { activeStorefrontProductFilter, activeVariantFilter } from "./catalog-query.ts";
import type { CatalogProductItem } from "./catalog.ts";

export const WISHLIST_COOKIE_NAME = "malli_wishlist_token";

export interface WishlistPopulatedItem extends CatalogProductItem {
  addedAt: string;
  preferredColor?: string;
  preferredVariantId?: string;
  isAvailable: boolean;
}

export interface EnrichedWishlist {
  _id: string | null;
  wishlistToken: string | null;
  userId: string | null;
  items: WishlistPopulatedItem[];
  productIds: string[];
  itemCount: number;
}

const STANDARD_SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "2XL", "3XL"];

function compareSizes(a: string, b: string): number {
  const idxA = STANDARD_SIZE_ORDER.indexOf(a.toUpperCase());
  const idxB = STANDARD_SIZE_ORDER.indexOf(b.toUpperCase());
  if (idxA !== -1 && idxB !== -1) return idxA - idxB;
  if (idxA !== -1) return -1;
  if (idxB !== -1) return 1;
  return a.localeCompare(b, undefined, { numeric: true });
}

/**
 * Pure deduplicating merge helper for combining a customer wishlist with a guest wishlist.
 * Preserves unique productIds while keeping the most recent addition metadata.
 */
export function mergeWishlistItems(
  primaryItems: IWishlistItem[],
  guestItems: IWishlistItem[],
): IWishlistItem[] {
  const byProductId = new Map<string, IWishlistItem>();

  for (const item of primaryItems) {
    byProductId.set(item.productId.toString(), item);
  }

  for (const gItem of guestItems) {
    const key = gItem.productId.toString();
    const existing = byProductId.get(key);
    if (!existing) {
      byProductId.set(key, gItem);
    } else {
      const existingTime = new Date(existing.addedAt || 0).getTime();
      const guestTime = new Date(gItem.addedAt || 0).getTime();
      byProductId.set(key, {
        productId: existing.productId,
        preferredVariantId:
          guestTime >= existingTime
            ? gItem.preferredVariantId || existing.preferredVariantId || null
            : existing.preferredVariantId || gItem.preferredVariantId || null,
        preferredColor:
          guestTime >= existingTime
            ? gItem.preferredColor || existing.preferredColor || null
            : existing.preferredColor || gItem.preferredColor || null,
        addedAt: guestTime > existingTime ? gItem.addedAt : existing.addedAt,
      });
    }
  }

  return Array.from(byProductId.values()).sort(
    (a, b) => new Date(b.addedAt || 0).getTime() - new Date(a.addedAt || 0).getTime(),
  );
}

/**
 * Resolves an existing wishlist without creating a new DB document if none exists yet.
 * Automatically claims/merges any guest wishlist when the user is signed in.
 */
export async function findWishlistReadOnly(params: {
  wishlistToken?: string | null;
  userId?: string | null;
}): Promise<IWishlist | null> {
  if (!process.env.MONGODB_URI && !process.env.MONGODB_DIRECT_URI) {
    return null;
  }

  await connectDB();
  const { wishlistToken, userId } = params;

  if (userId && mongoose.Types.ObjectId.isValid(userId)) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const userWishlist = await Wishlist.findOne({ userId: userObjectId });

    if (wishlistToken) {
      const guestWishlist = await Wishlist.findOne({
        wishlistToken,
        userId: null,
      });

      if (guestWishlist) {
        if (!userWishlist) {
          guestWishlist.userId = userObjectId;
          await guestWishlist.save();
          return guestWishlist;
        }
        if (guestWishlist.items.length > 0) {
          userWishlist.items = mergeWishlistItems(
            userWishlist.items,
            guestWishlist.items,
          );
          await userWishlist.save();
        }
        await Wishlist.deleteOne({ _id: guestWishlist._id });
      }
    }

    if (userWishlist) return userWishlist;
  }

  if (wishlistToken) {
    const tokenWishlist = await Wishlist.findOne({ wishlistToken });
    if (tokenWishlist) {
      if (userId && mongoose.Types.ObjectId.isValid(userId) && !tokenWishlist.userId) {
        tokenWishlist.userId = new mongoose.Types.ObjectId(userId);
        await tokenWishlist.save();
      }
      return tokenWishlist;
    }
  }

  return null;
}

/**
 * Finds or creates a wishlist document for write operations.
 */
export async function getOrCreateWishlist(params: {
  wishlistToken?: string | null;
  userId?: string | null;
}): Promise<IWishlist> {
  const existing = await findWishlistReadOnly(params);
  if (existing) return existing;

  await connectDB();
  const newToken =
    params.wishlistToken || `wish_${crypto.randomBytes(16).toString("hex")}`;

  return Wishlist.create({
    wishlistToken: newToken,
    userId:
      params.userId && mongoose.Types.ObjectId.isValid(params.userId)
        ? new mongoose.Types.ObjectId(params.userId)
        : null,
    items: [],
  });
}

/**
 * Adds, removes, or toggles a product inside a wishlist document.
 */
export async function toggleWishlistProduct(
  wishlistDoc: IWishlist,
  input: {
    productId: string;
    preferredVariantId?: string;
    preferredColor?: string;
    action?: "toggle" | "add" | "remove";
  },
): Promise<{ added: boolean; foundProduct: boolean }> {
  await connectDB();

  const existingIdx = wishlistDoc.items.findIndex(
    (item) => item.productId.toString() === input.productId,
  );
  const action = input.action || "toggle";
  const shouldRemove =
    action === "remove" || (action === "toggle" && existingIdx > -1);

  if (shouldRemove) {
    if (existingIdx > -1) {
      wishlistDoc.items.splice(existingIdx, 1);
      await wishlistDoc.save();
    }
    return { added: false, foundProduct: true };
  }

  // Verify product exists and is active on the storefront before saving
  const productExists = await Product.findOne({
    _id: new mongoose.Types.ObjectId(input.productId),
    ...activeStorefrontProductFilter(),
  })
    .select("_id")
    .lean();

  if (!productExists) {
    return { added: false, foundProduct: false };
  }

  const preferredVariantObjId =
    input.preferredVariantId && mongoose.Types.ObjectId.isValid(input.preferredVariantId)
      ? new mongoose.Types.ObjectId(input.preferredVariantId)
      : null;

  if (existingIdx > -1) {
    if (preferredVariantObjId) {
      wishlistDoc.items[existingIdx].preferredVariantId = preferredVariantObjId;
    }
    if (input.preferredColor) {
      wishlistDoc.items[existingIdx].preferredColor = input.preferredColor;
    }
    wishlistDoc.items[existingIdx].addedAt = new Date();
  } else {
    wishlistDoc.items.unshift({
      productId: new mongoose.Types.ObjectId(input.productId),
      preferredVariantId: preferredVariantObjId,
      preferredColor: input.preferredColor || null,
      addedAt: new Date(),
    });
  }

  await wishlistDoc.save();
  return { added: true, foundProduct: true };
}

/**
 * Hydrates saved product IDs with live DB product metadata, stock, and integer-paise pricing (Rules 1 & 2).
 */
export async function enrichWishlist(
  wishlistDoc: IWishlist | null,
): Promise<EnrichedWishlist> {
  if (!wishlistDoc || wishlistDoc.items.length === 0) {
    return {
      _id: wishlistDoc ? wishlistDoc._id.toString() : null,
      wishlistToken: wishlistDoc?.wishlistToken ?? null,
      userId: wishlistDoc?.userId?.toString() ?? null,
      items: [],
      productIds: [],
      itemCount: 0,
    };
  }

  await connectDB();
  void Brand;
  void Category;

  const now = new Date();
  const sortedItems = [...wishlistDoc.items].sort(
    (a, b) => new Date(b.addedAt || 0).getTime() - new Date(a.addedAt || 0).getTime(),
  );
  const productIds = sortedItems.map((item) => item.productId);

  const [products, variants, activeCampaigns] = await Promise.all([
    Product.find({
      _id: { $in: productIds },
      ...activeStorefrontProductFilter(),
    })
      .populate("brandId", "name slug")
      .populate("categoryId", "name slug")
      .lean(),
    Variant.find({
      productId: { $in: productIds },
      ...activeVariantFilter(),
    }).lean(),
    getActiveCampaigns(now),
  ]);

  const productMap = new Map<string, (typeof products)[number]>();
  for (const p of products) {
    productMap.set(p._id.toString(), p);
  }

  const variantsByProduct = new Map<string, (typeof variants)[number][]>();
  for (const v of variants) {
    const key = v.productId.toString();
    const list = variantsByProduct.get(key) || [];
    list.push(v);
    variantsByProduct.set(key, list);
  }

  const populatedItems: WishlistPopulatedItem[] = [];
  const activeProductIds: string[] = [];

  for (const entry of sortedItems) {
    const pId = entry.productId.toString();
    const p = productMap.get(pId);
    if (!p) continue;

    const pVariants = variantsByProduct.get(pId) || [];
    const sizeSet = new Set<string>();
    const colorSet = new Set<string>();
    let totalStock = 0;
    let compareAtPrice: number | undefined;

    for (const v of pVariants) {
      totalStock += v.stock || 0;
      if (v.compareAtPricePaise && (!compareAtPrice || v.compareAtPricePaise > compareAtPrice)) {
        compareAtPrice = v.compareAtPricePaise;
      }

      if (v.options instanceof Map) {
        const s = v.options.get("Size");
        const c = v.options.get("Color");
        if (s) sizeSet.add(s);
        if (c) colorSet.add(c);
      } else if (v.options && typeof v.options === "object") {
        const opt = v.options as Record<string, string>;
        if (opt.Size) sizeSet.add(opt.Size);
        if (opt.Color) colorSet.add(opt.Color);
      }
    }

    const colorList = Array.from(colorSet);
    const colorPrimaryImgMap = new Map<string, string>();
    const colorAllImgsMap = new Map<string, string[]>();

    for (const v of pVariants) {
      let cName: string | undefined;
      if (v.options instanceof Map) cName = v.options.get("Color");
      else if (v.options && typeof v.options === "object") {
        cName = (v.options as Record<string, string>).Color;
      }
      if (!cName) continue;
      const validImgs = (v.images || []).filter(
        (img) => Boolean(img) && !img.includes("simulated_"),
      );
      if (validImgs.length > 0 && !colorPrimaryImgMap.has(cName)) {
        colorPrimaryImgMap.set(cName, validImgs[0]);
        colorAllImgsMap.set(cName, validImgs);
      }
    }

    const distinctPrimaryImages = new Set(colorPrimaryImgMap.values());
    const hasDistinctColorImages = distinctPrimaryImages.size > 1;

    let firstImg = p.images?.[0] || "/images/placeholder.jpg";
    let secondImg = p.images?.[1] || firstImg;

    if (entry.preferredColor) {
      const targetColor = colorList.find(
        (c) => c.trim().toLowerCase() === entry.preferredColor?.trim().toLowerCase(),
      );
      if (targetColor && colorAllImgsMap.has(targetColor)) {
        const cImgs = colorAllImgsMap.get(targetColor)!;
        firstImg = cImgs[0] || firstImg;
        secondImg = cImgs[1] || firstImg;
      }
    }

    const swatches = colorList.map((c) => ({
      name: c,
      hex: getColorHex(c),
      ...(hasDistinctColorImages && colorPrimaryImgMap.get(c)
        ? { image: colorPrimaryImgMap.get(c) }
        : {}),
    }));

    const resolvedPricing = resolvePrice(pVariants[0] || null, p, activeCampaigns, now);

    const mappedVariants = pVariants.map((v) => {
      let optRec: Record<string, string> = {};
      if (v.options instanceof Map) optRec = Object.fromEntries(v.options);
      else if (v.options && typeof v.options === "object") {
        optRec = v.options as Record<string, string>;
      }
      return {
        _id: v._id.toString(),
        sku: v.sku,
        pricePaise: v.pricePaise,
        compareAtPricePaise: v.compareAtPricePaise,
        stock: v.stock,
        options: optRec,
        pricing: resolvePrice(v, p, activeCampaigns, now),
      };
    });

    const brandData =
      p.brandId && typeof p.brandId === "object" && "name" in p.brandId
        ? {
            _id: (p.brandId as unknown as { _id: mongoose.Types.ObjectId })._id.toString(),
            name: (p.brandId as unknown as { name: string }).name,
            slug: (p.brandId as unknown as { slug: string }).slug,
          }
        : undefined;

    const categoryData =
      p.categoryId && typeof p.categoryId === "object" && "name" in p.categoryId
        ? {
            _id: (p.categoryId as unknown as { _id: mongoose.Types.ObjectId })._id.toString(),
            name: (p.categoryId as unknown as { name: string }).name,
            slug: (p.categoryId as unknown as { slug: string }).slug,
          }
        : undefined;

    activeProductIds.push(pId);
    populatedItems.push({
      _id: pId,
      name: p.name,
      slug: p.slug,
      description: p.description,
      gender: p.gender,
      type: p.type,
      basePricePaise: p.basePricePaise,
      compareAtPricePaise:
        resolvedPricing.compareAtPrice || compareAtPrice || p.compareAtPricePaise,
      pricing: resolvedPricing,
      createdAt: p.createdAt ? p.createdAt.toISOString() : undefined,
      firstImage: firstImg,
      secondImage: secondImg,
      images: p.images || [],
      brand: brandData,
      category: categoryData,
      colorSwatches: swatches,
      availableSizes: Array.from(sizeSet).sort(compareSizes),
      availableColors: colorList,
      variants: mappedVariants,
      totalStock,
      hasStock: totalStock > 0,
      isAvailable: true,
      addedAt: entry.addedAt ? new Date(entry.addedAt).toISOString() : now.toISOString(),
      preferredColor: entry.preferredColor || undefined,
      preferredVariantId: entry.preferredVariantId?.toString() || undefined,
    });
  }

  return {
    _id: wishlistDoc._id.toString(),
    wishlistToken: wishlistDoc.wishlistToken,
    userId: wishlistDoc.userId?.toString() || null,
    items: populatedItems,
    productIds: activeProductIds,
    itemCount: populatedItems.length,
  };
}

