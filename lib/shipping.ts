import { z } from "zod";
import {
  FREE_SHIPPING_THRESHOLD_PAISE,
  STANDARD_SHIPPING_PAISE,
} from "./constants.ts";

export type ShippingMethodType = "STANDARD" | "EXPRESS";

export interface StoreShippingSettings {
  shippingEnabled: boolean;
  standardShippingPaise: number;
  freeShippingThresholdPaise: number;
  estimatedDeliveryText: string;
  shippingPolicyNote: string;
  expressShippingEnabled: boolean;
  expressShippingPaise: number;
  expressDeliveryText: string;
}

export const DEFAULT_SHIPPING_SETTINGS: StoreShippingSettings = {
  shippingEnabled: true,
  standardShippingPaise: STANDARD_SHIPPING_PAISE,
  freeShippingThresholdPaise: FREE_SHIPPING_THRESHOLD_PAISE,
  estimatedDeliveryText: "3–5 business days across India",
  shippingPolicyNote:
    "Standard pan-India delivery fee applies below the free-shipping threshold.",
  expressShippingEnabled: false,
  expressShippingPaise: 29900, // ₹299.00 express priority shipping
  expressDeliveryText: "1–2 business days (Priority Dispatch)",
};

export const UpdateShippingSettingsSchema = z.object({
  shippingEnabled: z.boolean(),
  standardShippingPaise: z
    .number()
    .int("Standard shipping charge must be an integer in paise")
    .min(0, "Standard shipping charge cannot be negative")
    .max(5000000, "Standard shipping charge exceeds allowed limit"),
  freeShippingThresholdPaise: z
    .number()
    .int("Free shipping threshold must be an integer in paise")
    .min(0, "Free shipping threshold cannot be negative")
    .max(10000000, "Free shipping threshold exceeds allowed limit"),
  estimatedDeliveryText: z
    .string()
    .trim()
    .min(2, "Estimated delivery timeline is required")
    .max(120, "Estimated delivery text is too long"),
  shippingPolicyNote: z
    .string()
    .trim()
    .max(300, "Shipping policy note is too long")
    .default(""),
  expressShippingEnabled: z.boolean().optional().default(false),
  expressShippingPaise: z
    .number()
    .int("Express shipping charge must be an integer in paise")
    .min(0, "Express shipping charge cannot be negative")
    .max(5000000, "Express shipping charge exceeds allowed limit")
    .optional()
    .default(DEFAULT_SHIPPING_SETTINGS.expressShippingPaise),
  expressDeliveryText: z
    .string()
    .trim()
    .min(2, "Express delivery timeline is required")
    .max(120, "Express delivery text is too long")
    .optional()
    .default(DEFAULT_SHIPPING_SETTINGS.expressDeliveryText),
});

export type UpdateShippingSettingsPayload = z.infer<
  typeof UpdateShippingSettingsSchema
>;

/**
 * Pure server/client shipping calculation strictly in integer paise (Rules 1 & 2).
 * - If subtotal <= 0 -> 0.
 * - If method === "EXPRESS" and `expressShippingEnabled` is true -> returns `expressShippingPaise`.
 * - For "STANDARD": returns 0 when disabled, fee is 0, or `subtotalPaise >= freeShippingThresholdPaise` (when threshold > 0); else `standardShippingPaise`.
 */
export function computeShippingPaise(
  subtotalPaise: number,
  settings: Partial<StoreShippingSettings> = DEFAULT_SHIPPING_SETTINGS,
  method: ShippingMethodType = "STANDARD",
): number {
  if (subtotalPaise <= 0) return 0;

  if (method === "EXPRESS" && settings.expressShippingEnabled) {
    return Math.max(
      0,
      Math.round(
        settings.expressShippingPaise ??
          DEFAULT_SHIPPING_SETTINGS.expressShippingPaise,
      ),
    );
  }

  const shippingEnabled =
    settings.shippingEnabled ?? DEFAULT_SHIPPING_SETTINGS.shippingEnabled;
  const standardPaise = Math.max(
    0,
    Math.round(
      settings.standardShippingPaise ??
        DEFAULT_SHIPPING_SETTINGS.standardShippingPaise,
    ),
  );
  const thresholdPaise = Math.max(
    0,
    Math.round(
      settings.freeShippingThresholdPaise ??
        DEFAULT_SHIPPING_SETTINGS.freeShippingThresholdPaise,
    ),
  );

  if (!shippingEnabled || standardPaise <= 0) {
    return 0;
  }

  if (thresholdPaise > 0 && subtotalPaise >= thresholdPaise) {
    return 0;
  }

  return standardPaise;
}

