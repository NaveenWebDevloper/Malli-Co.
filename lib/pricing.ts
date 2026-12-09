import { connectDB } from "./db.ts";
import { Campaign, type ICampaign } from "../models/Campaign.ts";
import { Collection } from "../models/Collection.ts";

export interface ResolvedPriceResult {
  basePrice: number; // Original price in paise
  compareAtPrice?: number; // Struck-through reference price in paise
  finalPrice: number; // Canonical discounted price in paise (never < 0, never > basePrice)
  discountPercent: number; // Computed discount percentage (0 - 100)
  appliedCampaignId?: string;
  appliedCampaignName?: string;
  badgeLabel?: string;
  themeColor?: string;
}

export interface PriceableVariant {
  pricePaise?: number;
  compareAtPricePaise?: number;
}

export interface PriceableProduct {
  _id?: unknown;
  basePricePaise?: number;
  compareAtPricePaise?: number;
  categoryId?: unknown;
  brandId?: unknown;
  gender?: string;
}

export type HydratedCampaign = ICampaign & {
  resolvedCollectionProductIds?: string[];
};

function extractIdStr(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object" && "_id" in val && (val as { _id?: unknown })._id) {
    return String((val as { _id: unknown })._id);
  }
  return String(val);
}

/**
 * Resolves the canonical final price for a product/variant against active campaigns.
 * Rule 1: Never trust client prices — compute strictly server-side.
 * Rule 2: Currency stored and calculated exclusively in integer paise.
 */
export function resolvePrice(
  variant: PriceableVariant | null | undefined,
  product: PriceableProduct,
  activeCampaigns: HydratedCampaign[],
  now: Date = new Date(),
): ResolvedPriceResult {
  // Regular selling price in integer paise
  const regularPrice =
    variant?.pricePaise !== undefined && variant.pricePaise !== null
      ? variant.pricePaise
      : product?.basePricePaise ?? 0;

  // Product or variant MRP (compare-at price) in integer paise
  const rawCompareAt =
    variant?.compareAtPricePaise && variant.compareAtPricePaise > 0
      ? variant.compareAtPricePaise
      : product?.compareAtPricePaise && product.compareAtPricePaise > 0
      ? product.compareAtPricePaise
      : undefined;

  if (regularPrice <= 0) {
    return {
      basePrice: regularPrice,
      compareAtPrice: rawCompareAt,
      finalPrice: regularPrice,
      discountPercent: 0,
    };
  }

  const productIdStr = extractIdStr(product?._id);
  const categoryIdStr = extractIdStr(product?.categoryId);
  const brandIdStr = extractIdStr(product?.brandId);
  const gender = product?.gender;

  // Filter campaigns applicable to this product
  const eligibleCampaigns: {
    campaign: HydratedCampaign;
    prospectivePrice: number;
    discountAmount: number;
  }[] = [];

  for (const c of activeCampaigns) {
    if (!c.active) continue;

    const start = new Date(c.startsAt).getTime();
    const end = new Date(c.endsAt).getTime();
    const nowTime = now.getTime();
    if (nowTime < start || nowTime > end) continue;

    if (c.scope?.excludeProductIds && c.scope.excludeProductIds.length > 0) {
      const isExcluded = c.scope.excludeProductIds.some(
        (id) => extractIdStr(id) === productIdStr,
      );
      if (isExcluded) continue;
    }

    if (c.scope?.gender && gender && c.scope.gender !== gender) {
      continue;
    }

    const mode = c.scope?.mode || "ALL";
    const scopeIds = (c.scope?.ids || []).map((id) => extractIdStr(id));

    let matchesScope = false;
    switch (mode) {
      case "ALL":
        matchesScope = true;
        break;
      case "CATEGORIES":
        matchesScope = Boolean(categoryIdStr) && scopeIds.includes(categoryIdStr);
        break;
      case "BRANDS":
        matchesScope = Boolean(brandIdStr) && scopeIds.includes(brandIdStr);
        break;
      case "PRODUCTS":
        matchesScope = Boolean(productIdStr) && scopeIds.includes(productIdStr);
        break;
      case "COLLECTIONS":
        matchesScope =
          Boolean(productIdStr) &&
          ((c.resolvedCollectionProductIds &&
            c.resolvedCollectionProductIds.includes(productIdStr)) ||
            scopeIds.includes(productIdStr) ||
            scopeIds.includes(categoryIdStr));
        break;
      default:
        matchesScope = false;
    }

    if (!matchesScope) continue;

    let discount = 0;
    const kind =
      c.discount?.kind ||
      (c.discount as unknown as { type?: "PERCENT" | "FLAT" })?.type;

    if (kind === "PERCENT") {
      discount = Math.round(regularPrice * (c.discount.value / 100));
    } else if (kind === "FLAT") {
      discount = Math.round(c.discount.value);
    }

    if (
      c.discount.maxDiscountAmount &&
      c.discount.maxDiscountAmount > 0 &&
      discount > c.discount.maxDiscountAmount
    ) {
      discount = c.discount.maxDiscountAmount;
    }

    discount = Math.max(0, Math.min(discount, regularPrice));
    const prospectivePrice = regularPrice - discount;

    eligibleCampaigns.push({
      campaign: c,
      prospectivePrice,
      discountAmount: discount,
    });
  }

  // If no active discount campaign applies, fall back to MRP vs regularPrice
  if (eligibleCampaigns.length === 0) {
    const validCompareAt =
      rawCompareAt && rawCompareAt > regularPrice ? rawCompareAt : undefined;
    const discountPercent = validCompareAt
      ? Math.round(((validCompareAt - regularPrice) / validCompareAt) * 100)
      : 0;

    return {
      basePrice: regularPrice,
      compareAtPrice: validCompareAt,
      finalPrice: regularPrice,
      discountPercent,
    };
  }

  // Single winner selection: highest priority, tie broken by lowest price
  eligibleCampaigns.sort((a, b) => {
    if (b.campaign.priority !== a.campaign.priority) {
      return b.campaign.priority - a.campaign.priority;
    }
    return a.prospectivePrice - b.prospectivePrice;
  });

  const winner = eligibleCampaigns[0];
  const finalPrice = winner.prospectivePrice;

  // Always expose struck-through reference price when discounted (MRP if higher, else regularPrice)
  const referencePrice =
    rawCompareAt && rawCompareAt > regularPrice ? rawCompareAt : regularPrice;
  const effectiveCompareAt =
    referencePrice > finalPrice ? referencePrice : undefined;

  const discountPercent =
    effectiveCompareAt && effectiveCompareAt > finalPrice
      ? Math.round(((effectiveCompareAt - finalPrice) / effectiveCompareAt) * 100)
      : 0;

  return {
    basePrice: regularPrice,
    compareAtPrice: effectiveCompareAt,
    finalPrice,
    discountPercent,
    appliedCampaignId: winner.campaign._id?.toString(),
    appliedCampaignName: winner.campaign.name,
    badgeLabel: winner.campaign.display?.badgeLabel,
    themeColor: winner.campaign.display?.themeColor,
  };
}

/**
 * Fetches all active campaigns within the current window and resolves any collection memberships.
 */
export async function getActiveCampaigns(
  now: Date = new Date(),
): Promise<HydratedCampaign[]> {
  try {
    await connectDB();
    const campaigns = (await Campaign.find({
      active: true,
      startsAt: { $lte: now },
      endsAt: { $gte: now },
    })
      .sort({ priority: -1, createdAt: -1 })
      .lean()) as unknown as HydratedCampaign[];

    const collectionScopeIds = new Set<string>();
    for (const c of campaigns) {
      if (c.scope?.mode === "COLLECTIONS" && Array.isArray(c.scope.ids)) {
        for (const id of c.scope.ids) {
          collectionScopeIds.add(extractIdStr(id));
        }
      }
    }

    if (collectionScopeIds.size > 0) {
      const collections = await Collection.find({
        _id: { $in: Array.from(collectionScopeIds) },
        active: true,
      })
        .select("productIds")
        .lean();

      const colProductMap = new Map<string, string[]>();
      for (const col of collections) {
        colProductMap.set(
          col._id.toString(),
          (col.productIds || []).map((id) => id.toString()),
        );
      }

      for (const c of campaigns) {
        if (c.scope?.mode === "COLLECTIONS" && Array.isArray(c.scope.ids)) {
          const resolvedIds = new Set<string>();
          for (const cid of c.scope.ids) {
            for (const pid of colProductMap.get(extractIdStr(cid)) || []) {
              resolvedIds.add(pid);
            }
          }
          c.resolvedCollectionProductIds = Array.from(resolvedIds);
        }
      }
    }

    return campaigns;
  } catch (error) {
    console.error("Failed to fetch active campaigns:", error);
    return [];
  }
}
