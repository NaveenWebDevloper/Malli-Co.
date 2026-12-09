import type { OrderStatus, PaymentStatus } from "@/models/Order";

export interface TrackingStage {
  stageIndex: number | null;
  headline: string;
  description: string;
  terminal: boolean;
}

export function computeTrackingStage(
  status: OrderStatus,
  paymentStatus: PaymentStatus,
  city = "your city",
): TrackingStage {
  if (status === "CANCELLED") return { stageIndex: null, headline: "Order Cancelled", description: paymentStatus === "REFUNDED" ? "Your refund has been initiated." : "This order is no longer being fulfilled.", terminal: true };
  if (status === "RETURNED") return { stageIndex: null, headline: "Return Received", description: paymentStatus === "REFUNDED" ? "Your refund has been initiated." : "Your returned order has been received.", terminal: true };
  if (status === "PENDING" && paymentStatus !== "PAID") return { stageIndex: 0, headline: "Awaiting Payment Confirmation", description: "We’ll begin preparing your garments as soon as payment is confirmed.", terminal: false };
  if (status === "SHIPPED") return { stageIndex: 3, headline: `Shipped — On the Way to ${city}`, description: "Your order is with the carrier and making its way to you.", terminal: false };
  if (status === "DELIVERED") return { stageIndex: 4, headline: "Delivered — Thank You for Shopping with Malli & Co.", description: "We hope you love your new garments.", terminal: true };
  if (status === "PACKED") return { stageIndex: 2, headline: "Packed & Quality Checked — Ready for Dispatch", description: "Your garments have passed our quality check and are ready to ship.", terminal: false };
  if (status === "CONFIRMED" || status === "PAID" || paymentStatus === "PAID") return { stageIndex: 1, headline: "Order Confirmed — Preparing Your Garments", description: "Your order is confirmed and our team is preparing it with care.", terminal: false };
  return { stageIndex: 0, headline: "Awaiting Payment Confirmation", description: "We’ll begin preparing your garments as soon as payment is confirmed.", terminal: false };
}
