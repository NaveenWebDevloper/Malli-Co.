import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import { Order } from "@/models/Order";
import { OrderIdParamSchema, UpdateOrderTrackingSchema } from "@/lib/validations/order";

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
  }

  const parsedParams = OrderIdParamSchema.safeParse(await context.params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "Validation failed", details: parsedParams.error.flatten().fieldErrors }, { status: 400 });
  }
  const { id } = parsedParams.data;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }
  const parsed = UpdateOrderTrackingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  await connectDB();
  const { courierName, trackingNumber, trackingUrl, estimatedDeliveryAt } = parsed.data;
  const order = await Order.findById(id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  order.set("trackingDetails", {
    shippedAt: order.trackingDetails?.shippedAt,
    deliveredAt: order.trackingDetails?.deliveredAt,
    courierName: courierName || undefined,
    trackingNumber: trackingNumber || undefined,
    trackingUrl: trackingUrl || undefined,
    estimatedDeliveryAt: estimatedDeliveryAt || undefined,
    updatedAt: new Date(),
  });
  const carrierUpdate = courierName ? `Courier updated: ${courierName}${trackingNumber ? ` (AWB: ${trackingNumber})` : ""}.` : "Shipment tracking details updated.";
  order.timeline.push({
    status: order.status,
    note: carrierUpdate,
    performedBy: session.user.name || session.user.email || "Admin",
    timestamp: new Date(),
  });
  await order.save();
  return NextResponse.json({ success: true, order });
}
