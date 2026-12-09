import { z } from "zod";

export const UpdateOrderStatusSchema = z.object({
  status: z.enum(
    [
      "PENDING",
      "PAID",
      "CONFIRMED",
      "PACKED",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
      "RETURNED",
    ],
    { message: "Invalid order status value" },
  ),
  note: z.string().max(500, "Note cannot exceed 500 characters").optional(),
});

export type UpdateOrderStatusInput = z.infer<typeof UpdateOrderStatusSchema>;

export const UpdateOrderTrackingSchema = z.object({
  courierName: z.string().trim().max(80).optional().or(z.literal("")),
  trackingNumber: z.string().trim().max(80).optional().or(z.literal("")),
  trackingUrl: z.union([
    z.literal(""),
    z.string().trim().max(2048).url().refine((value) => value.startsWith("https://"), {
      message: "Tracking URL must use HTTPS",
    }),
  ]).optional(),
  estimatedDeliveryAt: z.union([z.literal(""), z.coerce.date()]).optional(),
}).refine(
  (value) => !value.trackingUrl || Boolean(value.trackingNumber),
  { message: "A tracking URL requires a tracking number", path: ["trackingUrl"] },
);

export type UpdateOrderTrackingInput = z.infer<typeof UpdateOrderTrackingSchema>;

export const OrderIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid order ID"),
});

