import mongoose from "mongoose";
import { connectDB } from "./db.ts";
import { Product, type IProduct } from "../models/Product.ts";
import { Variant } from "../models/Variant.ts";
import { Brand } from "../models/Brand.ts";
import { Category } from "../models/Category.ts";
import { resolvePrice, getActiveCampaigns, type ResolvedPriceResult } from "./pricing.ts";
import { getColorHex } from "./collections.ts";
import { activeStorefrontProductFilter, activeVariantFilter } from "./catalog-query.ts";

export interface CatalogFilterOptions {
  gender?: "MEN" | "KIDS";
  categorySlug?: string;
  categorySlugs?: string[];
  brandSlug?: string;
  brandSlugs?: string[];
  sizes?: string[];
  colors?: string[];
  minPricePaise?: number;
  maxPricePaise?: number;
  search?: string;
  sortBy?: "newest" | "price-asc" | "price-desc";
  page?: number;
  limit?: number;
}

export interface CatalogProductItem {
  _id: string;
  name: string;
  slug: string;
  description: string;
  gender: "MEN" | "KIDS";
  type: "SIMPLE" | "VARIABLE";
  basePricePaise: number;
  compareAtPricePaise?: number;
  pricing: ResolvedPriceResult;
  createdAt?: string;
  firstImage: string;
  secondImage: string;
  images: string[];
  brand?: {
    _id: string;
    name: string;
    slug: string;
  };
  category?: {
    _id: string;
    name: string;
    slug: string;
  };
  colorSwatches: Array<{
    name: string;
    hex: string;
    image?: string;
  }>;
  availableSizes: string[];
  availableColors: string[];
  variants?: Array<{
    _id: string;
    sku: string;
    pricePaise: number;
    compareAtPricePaise?: number;
    stock: number;
    options: Record<string, string>;
    pricing: ResolvedPriceResult;
  }>;
  totalStock: number;
  hasStock: boolean;
  recommendationReason?: string;
}

export interface CatalogResult {
  products: CatalogProductItem[];
  totalCount: number;
  page: number;
  totalPages: number;
  filterFacets: {
    sizes: string[];
    sizeCounts?: { name: string; count: number }[];
    colors: string[];
    colorCounts?: { name: string; hex: string; count: number }[];
    brands: { name: string; slug: string; count: number }[];
    categories: { name: string; slug: string; count: number }[];
    minPricePaise: number;
    maxPricePaise: number;
  };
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
 * Queries catalog products with multi-dimensional filtering, facets, and sorting.
 */
export async function getCatalogProducts(
  options: CatalogFilterOptions = {},
): Promise<CatalogResult> {
  if (!process.env.MONGODB_URI && !process.env.MONGODB_DIRECT_URI) {
    return {
      products: [],
      totalCount: 0,
      page: 1,
      totalPages: 1,
      filterFacets: {
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: ["Navy Blue", "Olive Green", "Burgundy", "White"],
        brands: [],
        categories: [],
        minPricePaise: 99900,
        maxPricePaise: 999900,
      },
    };
  }

  try {
    await connectDB();
  } catch (err) {
    console.warn("[Catalog] DB connection unavailable, returning empty catalog fallback:", err);
    return {
      products: [],
      totalCount: 0,
      page: 1,
      totalPages: 1,
      filterFacets: {
        sizes: ["S", "M", "L", "XL", "XXL"],
        colors: ["Navy Blue", "Olive Green", "Burgundy", "White"],
        brands: [],
        categories: [],
        minPricePaise: 99900,
        maxPricePaise: 999900,
      },
    };
  }

  // Pre-fetch active promotion campaigns for server-side pricing resolution
  const activeCampaigns = await getActiveCampaigns();

  // Ensure related models are registered
  void Brand;
  void Category;
  void Variant;

  const {
    gender,
    categorySlug,
    categorySlugs = [],
    brandSlug,
    brandSlugs = [],
    sizes = [],
    colors = [],
    minPricePaise,
    maxPricePaise,
    search,
    sortBy = "newest",
    page = 1,
    limit = 12,
  } = options;

  const contextQuery: mongoose.FilterQuery<IProduct> = activeStorefrontProductFilter();

  if (gender) {
    contextQuery.gender = gender;
  }

  // Helper to resolve category ObjectIds (including subcategories or umbrella aliases)
  const resolveCategoryQueryIds = async (slugInput: string): Promise<{
    catIds: mongoose.Types.ObjectId[] | null;
    textFallbackRegex: string | null;
  }> => {
    const normalized = slugInput.toLowerCase().trim();
    const categoryDoc = await Category.findOne({ slug: normalized, isActive: true }).lean();
    if (categoryDoc) {
      const subcategories = await Category.find({ parentId: categoryDoc._id, isActive: true }).lean();
      return {
        catIds: [categoryDoc._id, ...subcategories.map((c) => c._id)] as mongoose.Types.ObjectId[],
        textFallbackRegex: null,
      };
    }

    let catRegex: RegExp | null = null;
    if (/^(?:mens?[-_]?)?shirts?$/i.test(normalized)) {
      catRegex = /shirt/i;
    } else if (/^(?:mens?[-_]?)?t[-_]?shirts?$|^tshirts?$/i.test(normalized)) {
      catRegex = /t[-_]?shirt|tee/i;
    } else if (/^(?:mens?[-_]?)?jeans?$/i.test(normalized)) {
      catRegex = /jean/i;
    } else if (/^(?:mens?[-_]?)?pants?$|trousers?$/i.test(normalized)) {
      catRegex = /pant|trouser/i;
    }

    if (catRegex) {
      const matchingCategories = await Category.find({
        $or: [{ slug: catRegex }, { name: catRegex }],
        isActive: true,
      }).lean();

      if (matchingCategories.length > 0) {
        return {
          catIds: matchingCategories.map((c) => c._id) as mongoose.Types.ObjectId[],
          textFallbackRegex: null,
        };
      }
      return {
        catIds: null,
        textFallbackRegex: normalized.replace(/[-_]/g, " "),
      };
    }

    return { catIds: null, textFallbackRegex: null };
  };

  // Page-level category scope (e.g., /category/[slug])
  if (categorySlug) {
    const resolved = await resolveCategoryQueryIds(categorySlug);
    if (resolved.catIds) {
      contextQuery.categoryId = { $in: resolved.catIds };
    } else if (resolved.textFallbackRegex) {
      contextQuery.$or = [
        { name: { $regex: resolved.textFallbackRegex, $options: "i" } },
        { description: { $regex: resolved.textFallbackRegex, $options: "i" } },
      ];
    }
  }

  // Search keyword
  if (search && search.trim()) {
    const searchOr = [
      { name: { $regex: search.trim(), $options: "i" } },
      { description: { $regex: search.trim(), $options: "i" } },
    ];
    if (contextQuery.$or) {
      contextQuery.$and = [{ $or: contextQuery.$or }, { $or: searchOr }];
      delete contextQuery.$or;
    } else {
      contextQuery.$or = searchOr;
    }
  }

  // Sorting
  let sortObj: Record<string, 1 | -1> = { createdAt: -1 };
  if (sortBy === "price-asc") {
    sortObj = { basePricePaise: 1 };
  } else if (sortBy === "price-desc") {
    sortObj = { basePricePaise: -1 };
  }

  // 1. Fetch lightweight base context products & active metadata to compute accurate facets
  const [contextProducts, allBrands, allCategories] = await Promise.all([
    Product.find(contextQuery)
      .select("_id categoryId brandId basePricePaise createdAt")
      .sort(sortObj)
      .lean(),
    Brand.find({ isActive: true }).select("name slug").lean(),
    Category.find({ isActive: true, ...(gender ? { gender } : {}) })
      .select("name slug parentId")
      .lean(),
  ]);

  const contextProductIds = contextProducts.map((p) => p._id);

  const contextVariants =
    contextProductIds.length > 0
      ? await Variant.find(
          activeVariantFilter({
            productId: { $in: contextProductIds },
          }),
        )
          .select("productId options pricePaise compareAtPricePaise stock")
          .lean()
      : [];

  const contextVariantsByProduct = new Map<string, typeof contextVariants>();
  for (const v of contextVariants) {
    const pId = v.productId.toString();
    const list = contextVariantsByProduct.get(pId) || [];
    list.push(v);
    contextVariantsByProduct.set(pId, list);
  }

  // Build facet counts across the entire page context
  const categoryCountMap = new Map<string, number>();
  const brandCountMap = new Map<string, number>();
  const sizeCountMap = new Map<string, number>();
  const colorCountMap = new Map<string, number>();
  let observedMinPrice = Infinity;
  let observedMaxPrice = 0;

  // Map product attributes for filtering
  const productFacetMeta = new Map<
    string,
    { sizes: Set<string>; colors: Set<string>; effectivePrice: number }
  >();

  for (const p of contextProducts) {
    const pId = p._id.toString();
    const pVars = contextVariantsByProduct.get(pId) || [];

    if (p.categoryId) {
      const catIdStr = p.categoryId.toString();
      categoryCountMap.set(catIdStr, (categoryCountMap.get(catIdStr) || 0) + 1);
    }
    if (p.brandId) {
      const brandIdStr = p.brandId.toString();
      brandCountMap.set(brandIdStr, (brandCountMap.get(brandIdStr) || 0) + 1);
    }

    const pSizes = new Set<string>();
    const pColors = new Set<string>();
    let minVariantPrice = p.basePricePaise;

    for (const v of pVars) {
      if (typeof v.pricePaise === "number" && v.pricePaise > 0) {
        minVariantPrice = Math.min(minVariantPrice, v.pricePaise);
      }

      if (v.options instanceof Map) {
        const s = v.options.get("Size");
        const c = v.options.get("Color");
        if (s) pSizes.add(s);
        if (c) pColors.add(c);
      } else if (v.options && typeof v.options === "object") {
        const opt = v.options as Record<string, string>;
        if (opt.Size) pSizes.add(opt.Size);
        if (opt.Color) pColors.add(opt.Color);
      }
    }

    if (minVariantPrice < observedMinPrice) observedMinPrice = minVariantPrice;
    if (minVariantPrice > observedMaxPrice) observedMaxPrice = minVariantPrice;

    for (const s of pSizes) {
      sizeCountMap.set(s, (sizeCountMap.get(s) || 0) + 1);
    }
    for (const c of pColors) {
      colorCountMap.set(c, (colorCountMap.get(c) || 0) + 1);
    }

    productFacetMeta.set(pId, {
      sizes: pSizes,
      colors: pColors,
      effectivePrice: minVariantPrice,
    });
  }

  // Resolve sidebar multi-category & multi-brand filter IDs
  const selectedCategoryIds = new Set<string>();
  const combinedCatSlugs = categorySlugs.filter(Boolean);
  if (combinedCatSlugs.length > 0) {
    for (const slugItem of combinedCatSlugs) {
      const catDoc = allCategories.find((c) => c.slug === slugItem.toLowerCase().trim());
      if (catDoc) {
        selectedCategoryIds.add(catDoc._id.toString());
        for (const sub of allCategories) {
          if (sub.parentId && sub.parentId.toString() === catDoc._id.toString()) {
            selectedCategoryIds.add(sub._id.toString());
          }
        }
      }
    }
  }

  const selectedBrandIds = new Set<string>();
  const combinedBrandSlugs = [...(brandSlug ? [brandSlug] : []), ...brandSlugs].filter(Boolean);
  if (combinedBrandSlugs.length > 0) {
    for (const bSlug of combinedBrandSlugs) {
      const brandDoc = allBrands.find((b) => b.slug === bSlug.toLowerCase().trim());
      if (brandDoc) {
        selectedBrandIds.add(brandDoc._id.toString());
      }
    }
  }

  // Filter matching products accurately before pagination
  const normalizedSizes = sizes.map((s) => s.toLowerCase());
  const normalizedColors = colors.map((c) => c.toLowerCase());

  const filteredContextProducts = contextProducts.filter((p) => {
    const pId = p._id.toString();
    const meta = productFacetMeta.get(pId);

    if (combinedCatSlugs.length > 0) {
      if (!p.categoryId || !selectedCategoryIds.has(p.categoryId.toString())) {
        return false;
      }
    }

    if (combinedBrandSlugs.length > 0) {
      if (!p.brandId || !selectedBrandIds.has(p.brandId.toString())) {
        return false;
      }
    }

    if (minPricePaise !== undefined && (meta?.effectivePrice ?? p.basePricePaise) < minPricePaise) {
      return false;
    }
    if (maxPricePaise !== undefined && (meta?.effectivePrice ?? p.basePricePaise) > maxPricePaise) {
      return false;
    }

    if (normalizedSizes.length > 0) {
      const hasMatchingSize = meta
        ? Array.from(meta.sizes).some((s) => normalizedSizes.includes(s.toLowerCase()))
        : false;
      if (!hasMatchingSize) return false;
    }

    if (normalizedColors.length > 0) {
      const hasMatchingColor = meta
        ? Array.from(meta.colors).some((c) => normalizedColors.includes(c.toLowerCase()))
        : false;
      if (!hasMatchingColor) return false;
    }

    return true;
  });

  const totalCount = filteredContextProducts.length;
  const totalPages = Math.ceil(totalCount / limit) || 1;
  const skip = (page - 1) * limit;
  const pagedIds = filteredContextProducts.slice(skip, skip + limit).map((p) => p._id);

  // 2. Fetch full documents only for the current page
  const rawPagedProducts =
    pagedIds.length > 0
      ? await Product.find({ _id: { $in: pagedIds } })
          .populate("brandId", "name slug")
          .populate("categoryId", "name slug")
          .lean()
      : [];

  const pagedMap = new Map<string, (typeof rawPagedProducts)[number]>();
  for (const prod of rawPagedProducts) {
    pagedMap.set(prod._id.toString(), prod);
  }
  const products = pagedIds
    .map((id) => pagedMap.get(id.toString()))
    .filter((p): p is (typeof rawPagedProducts)[number] => Boolean(p));

  const variantsByProduct = new Map<string, typeof contextVariants>();
  for (const id of pagedIds) {
    const pId = id.toString();
    variantsByProduct.set(pId, contextVariantsByProduct.get(pId) || []);
  }

  // 3. Map into catalog items
  const catalogProducts: CatalogProductItem[] = [];

  for (const p of products) {
    const pVariants = variantsByProduct.get(p._id.toString()) || [];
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

    let firstImg = p.images?.[0] || "/images/placeholder.jpg";
    let secondImg = p.images?.[1] || firstImg;
    const resolvedPricing = resolvePrice(pVariants[0] || null, p, activeCampaigns);
    const colorList = Array.from(colorSet);

    const colorPrimaryImgMap = new Map<string, string>();
    const colorAllImgsMap = new Map<string, string[]>();
    for (const v of pVariants) {
      let cName: string | undefined;
      if (v.options instanceof Map) {
        cName = v.options.get("Color");
      } else if (v.options && typeof v.options === "object") {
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

    // When filtered by Color, prioritize the selected color variant's photo on the card
    if (colors.length > 0) {
      const normalizedTargets = colors.map((c) => c.trim().toLowerCase());
      const matchedColor = colorList.find((c) =>
        normalizedTargets.includes(c.trim().toLowerCase()),
      );
      if (matchedColor && colorAllImgsMap.has(matchedColor)) {
        const cImgs = colorAllImgsMap.get(matchedColor)!;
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

    const mappedVariants = pVariants.map((v) => {
      let optRec: Record<string, string> = {};
      if (v.options instanceof Map) optRec = Object.fromEntries(v.options);
      else if (v.options && typeof v.options === "object") optRec = v.options as Record<string, string>;
      return {
        _id: v._id.toString(),
        sku: v.sku,
        pricePaise: v.pricePaise,
        compareAtPricePaise: v.compareAtPricePaise,
        stock: v.stock,
        options: optRec,
        pricing: resolvePrice(v, p, activeCampaigns),
      };
    });

    catalogProducts.push({
      _id: p._id.toString(),
      name: p.name,
      slug: p.slug,
      description: p.description,
      gender: p.gender,
      type: p.type,
      basePricePaise: p.basePricePaise,
      compareAtPricePaise: resolvedPricing.compareAtPrice || compareAtPrice || p.compareAtPricePaise,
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
    });
  }

  // 4. Build sorted facet lists with real counts
  const sortedSizeEntries = Array.from(sizeCountMap.entries())
    .sort(([a], [b]) => compareSizes(a, b))
    .map(([name, count]) => ({ name, count }));

  const sortedColorEntries = Array.from(colorCountMap.entries())
    .sort(([, countA], [, countB]) => countB - countA)
    .map(([name, count]) => ({ name, hex: getColorHex(name), count }));

  const categoryFacets = allCategories
    .map((c) => ({
      name: c.name,
      slug: c.slug,
      count: categoryCountMap.get(c._id.toString()) || 0,
    }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  const brandFacets = allBrands
    .map((b) => ({
      name: b.name,
      slug: b.slug,
      count: brandCountMap.get(b._id.toString()) || 0,
    }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count);

  return {
    products: catalogProducts,
    totalCount,
    page,
    totalPages,
    filterFacets: {
      sizes: sortedSizeEntries.map((s) => s.name),
      sizeCounts: sortedSizeEntries,
      colors: sortedColorEntries.map((c) => c.name),
      colorCounts: sortedColorEntries,
      brands: brandFacets,
      categories: categoryFacets,
      minPricePaise: observedMinPrice === Infinity ? 49900 : observedMinPrice,
      maxPricePaise: observedMaxPrice === 0 ? 999900 : observedMaxPrice,
    },
  };
}

export interface DetailedProduct {
  _id: string;
  name: string;
  slug: string;
  description: string;
  gender: "MEN" | "KIDS";
  type: "SIMPLE" | "VARIABLE";
  basePricePaise: number;
  status: "ACTIVE" | "DRAFT";
  pricing?: ResolvedPriceResult;
  createdAt?: string;
  activeCampaign?: {
    id: string;
    name: string;
    badgeLabel?: string;
    endsAt: string;
    startsAt: string;
  };
  images: string[];
  brand?: {
    _id: string;
    name: string;
    slug: string;
    description?: string;
  };
  category?: {
    _id: string;
    name: string;
    slug: string;
  };
  variants: {
    _id: string;
    sku: string;
    pricePaise: number;
    compareAtPricePaise?: number;
    pricing?: ResolvedPriceResult;
    stock: number;
    images: string[];
    options: Record<string, string>;
    isDefault: boolean;
  }[];
}

/**
 * Retrieves a single product by slug with full active variants, brand, and category.
 */
export async function getProductBySlug(slug: string): Promise<DetailedProduct | null> {
  if (!process.env.MONGODB_URI && !process.env.MONGODB_DIRECT_URI) {
    return null;
  }

  await connectDB();

  void Brand;
  void Category;

  const product = await Product.findOne(activeStorefrontProductFilter({ slug }))
    .populate("brandId", "name slug description")
    .populate("categoryId", "name slug")
    .lean();

  if (!product) return null;

  const variants = await Variant.find(
    activeVariantFilter({
      productId: product._id,
    })
  ).lean();

  const activeCampaigns = await getActiveCampaigns();

  const mappedVariants = variants.map((v) => {
    let optionsRecord: Record<string, string> = {};
    if (v.options instanceof Map) {
      optionsRecord = Object.fromEntries(v.options);
    } else if (v.options && typeof v.options === "object") {
      optionsRecord = v.options as Record<string, string>;
    }

    const vPricing = resolvePrice(v, product, activeCampaigns);

    return {
      _id: v._id.toString(),
      sku: v.sku,
      pricePaise: v.pricePaise,
      compareAtPricePaise: v.compareAtPricePaise,
      pricing: vPricing,
      stock: v.stock,
      images: (v.images || []).filter((img) => Boolean(img) && !img.includes("simulated_")),
      options: optionsRecord,
      isDefault: v.isDefault,
    };
  });

  const defaultOrFirstVariant = mappedVariants.find((v) => v.isDefault) || mappedVariants[0] || null;
  const productPricing = resolvePrice(defaultOrFirstVariant, product, activeCampaigns);

  let activeCampaignMeta: DetailedProduct["activeCampaign"] = undefined;
  if (productPricing.appliedCampaignId) {
    const winnerCampaign = activeCampaigns.find(
      (c) => c._id?.toString() === productPricing.appliedCampaignId,
    );
    if (winnerCampaign) {
      activeCampaignMeta = {
        id: winnerCampaign._id.toString(),
        name: winnerCampaign.name,
        badgeLabel: winnerCampaign.display?.badgeLabel || productPricing.badgeLabel,
        endsAt: winnerCampaign.endsAt.toISOString(),
        startsAt: winnerCampaign.startsAt.toISOString(),
      };
    }
  }

  const brandData =
    product.brandId && typeof product.brandId === "object" && "name" in product.brandId
      ? {
          _id: (product.brandId as unknown as { _id: mongoose.Types.ObjectId })._id.toString(),
          name: (product.brandId as unknown as { name: string }).name,
          slug: (product.brandId as unknown as { slug: string }).slug,
          description: (product.brandId as unknown as { description?: string }).description,
        }
      : undefined;

  const categoryData =
    product.categoryId && typeof product.categoryId === "object" && "name" in product.categoryId
      ? {
          _id: (product.categoryId as unknown as { _id: mongoose.Types.ObjectId })._id.toString(),
          name: (product.categoryId as unknown as { name: string }).name,
          slug: (product.categoryId as unknown as { slug: string }).slug,
        }
      : undefined;

  return {
    _id: product._id.toString(),
    name: product.name,
    slug: product.slug,
    description: product.description,
    gender: product.gender,
    type: product.type,
    basePricePaise: product.basePricePaise,
    status: product.status,
    pricing: productPricing,
    createdAt: product.createdAt ? product.createdAt.toISOString() : undefined,
    activeCampaign: activeCampaignMeta,
    images: product.images || [],
    brand: brandData,
    category: categoryData,
    variants: mappedVariants,
  };
}

/**
 * Builds Schema.org JSON-LD Structured Data for a Product.
 */
export function buildProductJsonLd(product: DetailedProduct, baseUrl: string) {
  const images =
    product.images.length > 0
      ? product.images.map((img) => (img.startsWith("http") ? img : `${baseUrl}${img}`))
      : [`${baseUrl}/images/placeholder.jpg`];

  const offers = product.variants.map((v) => ({
    "@type": "Offer",
    sku: v.sku,
    price: (v.pricePaise / 100).toFixed(2),
    priceCurrency: "INR",
    availability:
      v.stock > 0
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    url: `${baseUrl}/product/${product.slug}`,
  }));

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: images,
    description: product.description,
    sku: product.variants[0]?.sku || product.slug,
    brand: {
      "@type": "Brand",
      name: product.brand?.name || "Malli & Co.",
    },
    category: product.category?.name || (product.gender === "MEN" ? "Men's Apparel" : "Kids' Apparel"),
    offers: offers.length === 1 ? offers[0] : offers,
  };
}
