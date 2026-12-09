import mongoose, { Schema, Document, Model } from "mongoose";

export type CouponKind = "PERCENT" | "FLAT";

export interface ICoupon extends Document {
  code: string;
  title: string;
  description?: string;
  kind: CouponKind;
  value: number; // PERCENT: 1-90; FLAT: integer paise
  maxDiscountPaise?: number; // Optional cap in integer paise
  minOrderPaise: number; // Minimum order subtotal in integer paise
  usageLimit?: number; // Max total redemptions allowed
  usedCount: number; // Atomic redemption counter
  startsAt: Date;
  endsAt: Date;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CouponSchema = new Schema<ICoupon>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
      maxlength: 40,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    kind: {
      type: String,
      enum: ["PERCENT", "FLAT"],
      required: true,
    },
    value: {
      type: Number,
      required: true,
      min: 1,
    },
    maxDiscountPaise: {
      type: Number,
      min: 0,
      default: undefined,
    },
    minOrderPaise: {
      type: Number,
      default: 0,
      min: 0,
    },
    usageLimit: {
      type: Number,
      min: 1,
      default: undefined,
    },
    usedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    startsAt: {
      type: Date,
      required: true,
      index: true,
    },
    endsAt: {
      type: Date,
      required: true,
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true },
);

// Explicit schema indexes (Rule 4)
CouponSchema.index({ active: 1, startsAt: 1, endsAt: 1 });
CouponSchema.index({ createdAt: -1 });

export const Coupon: Model<ICoupon> =
  (mongoose?.models && mongoose.models.Coupon) ||
  mongoose.model<ICoupon>("Coupon", CouponSchema);

export default Coupon;

