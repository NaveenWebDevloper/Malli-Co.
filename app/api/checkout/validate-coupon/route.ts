import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import { Variant } from "@/models/Variant";
import { Product } from "@/models/Product";
import { ValidateCouponPayloadSchema } from "@/lib/validations/discount";
import { getActiveCampaigns, resolvePrice } from "@/lib/pricing";
import { validateCouponForSubtotal } from "@/lib/coupons";
import {
  getOrCreateCart,
  enrichCart,
} from "@/lib/cart";
import { getStoreShippingSettings } from "@/lib/settings";
import { computeShippingPaise } from "@/lib/shipping";

export const dynamic = "force-dynamic";

/**
 * POST /api/checkout/validate-coupon
 * Validates a checkout promo code strictly on server-computed cart subtotal (Rule 1 & Rule 2).
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = ValidateCouponPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        valid: false,
        error: "Please enter a valid promo code.",
      },
      { status: 400 },
    );
  }

  await connectDB();
  void Product;
  const { code, items: requestedItems, shippingMethod = "STANDARD" } = parsed.data;
  const now = new Date();

  let subtotalPaise = 0;

  if (requestedItems && requestedItems.length > 0) {
    // Recompute canonical subtotal strictly from MongoDB Variant & Product records
    const activeCampaigns = await getActiveCampaigns(now);
    const variantIds = requestedItems.map((i) => i.variantId);
    const variants = await Variant.find({
      _id: { $in: variantIds },
      deletedAt: null,
      status: "ACTIVE",
    })
      .populate("productId")
      .lean();

    const variantMap = new Map(variants.map((v) => [v._id.toString(), v]));

    for (const item of requestedItems) {
      const v = variantMap.get(item.variantId);
      if (!v) continue;
      const p = v.productId as unknown as Record<string, unknown>;
      const resolved = resolvePrice(v, p || {}, activeCampaigns, now);
      subtotalPaise += resolved.finalPrice * item.quantity;
    }
  } else {
    const cookieStore = await cookies();
    const cartToken = cookieStore.get("malli_cart_token")?.value || null;
    const session = await auth();
    const cartDoc = await getOrCreateCart({
      cartToken,
      userId: session?.user?.id || null,
    });
    const enriched = await enrichCart(cartDoc);
    subtotalPaise = enriched.totals.subtotalPaise;
  }

  const validation = await validateCouponForSubtotal(code, subtotalPaise, now);

  if (!validation.valid) {
    return NextResponse.json(
      {
        valid: false,
        error: validation.message,
        discountPaise: 0,
      },
      { status: 400 },
    );
  }

  const shippingSettings = await getStoreShippingSettings();
  const effectiveMethod =
    shippingMethod === "EXPRESS" && shippingSettings.expressShippingEnabled
      ? "EXPRESS"
      : "STANDARD";
  const discountedSubtotal = Math.max(0, subtotalPaise - validation.discountPaise);
  const shippingPaise = computeShippingPaise(
    discountedSubtotal,
    shippingSettings,
    effectiveMethod,
  );
  const taxPaise = Math.round(discountedSubtotal * 0.05);
  const totalPaise = discountedSubtotal + shippingPaise + taxPaise;

  return NextResponse.json({
    valid: true,
    message: validation.message,
    discountPaise: validation.discountPaise,
    coupon: validation.coupon,
    updatedTotals: {
      subtotalPaise,
      couponDiscountPaise: validation.discountPaise,
      shippingPaise,
      taxPaise,
      totalPaise,
    },
  });
}
