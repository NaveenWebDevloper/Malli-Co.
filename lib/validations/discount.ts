import { z } from "zod";

export const CouponCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "Coupon code must be at least 3 characters")
      .max(40, "Coupon code cannot exceed 40 characters")
      .regex(/^[A-Z0-9_-]+$/, "Coupon code can only contain letters, numbers, - and _"),
    title: z.string().trim().min(2, "Title is required").max(100),
    description: z.string().trim().max(300).optional().default(""),
    kind: z.enum(["PERCENT", "FLAT"]),
    value: z.number().int("Discount value must be an integer"),
    maxDiscountPaise: z.number().int().positive().optional().nullable(),
    minOrderPaise: z.number().int().min(0).default(0),
    usageLimit: z.number().int().positive().optional().nullable(),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    active: z.boolean().default(true),
  })
  .refine(
    (data) => {
      if (data.kind === "PERCENT") {
        return data.value >= 1 && data.value <= 90;
      }
      return data.value > 0;
    },
    {
      message:
        "Percentage coupon must be between 1 and 90; flat coupon must be positive integer paise",
      path: ["value"],
    },
  )
  .refine((data) => data.endsAt.getTime() > data.startsAt.getTime(), {
    message: "End date must be strictly after start date",
    path: ["endsAt"],
  });

export const CouponUpdateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3)
      .max(40)
      .regex(/^[A-Z0-9_-]+$/)
      .optional(),
    title: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(300).optional(),
    kind: z.enum(["PERCENT", "FLAT"]).optional(),
    value: z.number().int().min(1).optional(),
    maxDiscountPaise: z.number().int().positive().optional().nullable(),
    minOrderPaise: z.number().int().min(0).optional(),
    usageLimit: z.number().int().positive().optional().nullable(),
    startsAt: z.coerce.date().optional(),
    endsAt: z.coerce.date().optional(),
    active: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (data.kind === "PERCENT" && data.value !== undefined) {
        return data.value >= 1 && data.value <= 90;
      }
      return true;
    },
    {
      message: "Percentage coupon must be between 1 and 90",
      path: ["value"],
    },
  );

export const ValidateCouponPayloadSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, "Please enter a coupon code")
    .max(40),
  shippingMethod: z.enum(["STANDARD", "EXPRESS"]).optional().default("STANDARD"),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.number().int().min(1),
      }),
    )
    .optional(),
});

