import { z } from "zod";

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export const ToggleWishlistSchema = z.object({
  productId: z
    .string()
    .trim()
    .regex(OBJECT_ID_REGEX, "Valid product ID is required"),
  preferredVariantId: z
    .string()
    .trim()
    .regex(OBJECT_ID_REGEX, "Valid variant ID is required")
    .optional(),
  preferredColor: z.string().trim().min(1).max(80).optional(),
  action: z.enum(["toggle", "add", "remove"]).optional().default("toggle"),
});

export const RemoveWishlistItemSchema = z
  .object({
    productId: z
      .string()
      .trim()
      .regex(OBJECT_ID_REGEX, "Valid product ID is required")
      .optional(),
    clearAll: z.boolean().optional(),
  })
  .refine((data) => Boolean(data.productId) || data.clearAll === true, {
    message: "Provide a productId or set clearAll to true",
  });

export type ToggleWishlistPayload = z.infer<typeof ToggleWishlistSchema>;
export type RemoveWishlistItemPayload = z.infer<typeof RemoveWishlistItemSchema>;

