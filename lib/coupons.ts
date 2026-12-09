import { connectDB } from "./db.ts";
import { Coupon, type ICoupon } from "../models/Coupon.ts";

export interface CouponValidationResult {
  valid: boolean;
  message: string;
  discountPaise: number;
  coupon?: {
    id: string;
    code: string;
    title: string;
    kind: "PERCENT" | "FLAT";
    value: number;
    maxDiscountPaise?: number;
    minOrderPaise: number;
  };
}

/**
 * Pure server-side coupon math strictly in integer paise (Rule 1 & Rule 2).
 */
export function computeCouponDiscountPaise(
  coupon: Pick<
    ICoupon,
    | "code"
    | "title"
    | "kind"
    | "value"
    | "maxDiscountPaise"
    | "minOrderPaise"
    | "usageLimit"
    | "usedCount"
    | "startsAt"
    | "endsAt"
    | "active"
  >,
  subtotalPaise: number,
  now: Date = new Date(),
): { valid: boolean; discountPaise: number; message: string } {
  if (!coupon.active) {
    return {
      valid: false,
      discountPaise: 0,
      message: `Promo code ${coupon.code} is currently inactive.`,
    };
  }

  const nowMs = now.getTime();
  const startsMs = new Date(coupon.startsAt).getTime();
  const endsMs = new Date(coupon.endsAt).getTime();

  if (nowMs < startsMs) {
    return {
      valid: false,
      discountPaise: 0,
      message: `Promo code ${coupon.code} is not active yet.`,
    };
  }

  if (nowMs > endsMs) {
    return {
      valid: false,
      discountPaise: 0,
      message: `Promo code ${coupon.code} has expired.`,
    };
  }

  if (
    typeof coupon.usageLimit === "number" &&
    coupon.usageLimit > 0 &&
    (coupon.usedCount || 0) >= coupon.usageLimit
  ) {
    return {
      valid: false,
      discountPaise: 0,
      message: `Promo code ${coupon.code} has reached its redemption limit.`,
    };
  }

  if (subtotalPaise <= 0) {
    return {
      valid: false,
      discountPaise: 0,
      message: "Cart subtotal must be greater than zero.",
    };
  }

  if (coupon.minOrderPaise > 0 && subtotalPaise < coupon.minOrderPaise) {
    const minRupees = Math.ceil(coupon.minOrderPaise / 100).toLocaleString("en-IN");
    return {
      valid: false,
      discountPaise: 0,
      message: `Minimum order subtotal of ₹${minRupees} required for code ${coupon.code}.`,
    };
  }

  let discount = 0;
  if (coupon.kind === "PERCENT") {
    discount = Math.round(subtotalPaise * (coupon.value / 100));
    if (
      typeof coupon.maxDiscountPaise === "number" &&
      coupon.maxDiscountPaise > 0 &&
      discount > coupon.maxDiscountPaise
    ) {
      discount = coupon.maxDiscountPaise;
    }
  } else if (coupon.kind === "FLAT") {
    discount = Math.round(coupon.value);
  }

  discount = Math.max(0, Math.min(discount, subtotalPaise));

  return {
    valid: true,
    discountPaise: discount,
    message:
      coupon.kind === "PERCENT"
        ? `Applied ${coupon.code} (${coupon.value}% off)`
        : `Applied ${coupon.code} (₹${Math.round(discount / 100)} off)`,
  };
}

/**
 * Fetches coupon from MongoDB and computes canonical discount against server subtotal.
 */
export async function validateCouponForSubtotal(
  rawCode: string,
  subtotalPaise: number,
  now: Date = new Date(),
): Promise<CouponValidationResult> {
  const normalizedCode = rawCode.trim().toUpperCase();
  if (!normalizedCode) {
    return {
      valid: false,
      message: "Please enter a promo code.",
      discountPaise: 0,
    };
  }

  await connectDB();
  const couponDoc = await Coupon.findOne({ code: normalizedCode }).lean();

  if (!couponDoc) {
    return {
      valid: false,
      message: `Invalid promo code "${normalizedCode}".`,
      discountPaise: 0,
    };
  }

  const evalRes = computeCouponDiscountPaise(couponDoc, subtotalPaise, now);
  if (!evalRes.valid) {
    return {
      valid: false,
      message: evalRes.message,
      discountPaise: 0,
    };
  }

  return {
    valid: true,
    message: evalRes.message,
    discountPaise: evalRes.discountPaise,
    coupon: {
      id: couponDoc._id.toString(),
      code: couponDoc.code,
      title: couponDoc.title,
      kind: couponDoc.kind,
      value: couponDoc.value,
      maxDiscountPaise: couponDoc.maxDiscountPaise,
      minOrderPaise: couponDoc.minOrderPaise || 0,
    },
  };
}

