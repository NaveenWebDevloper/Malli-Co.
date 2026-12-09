import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import { Order, type IOrder } from "@/models/Order";
import { OrderIdParamSchema, UpdateOrderTrackingSchema } from "@/lib/validations/order";
import mongoose from "mongoose";
import { enqueueTrackingUpdateEmail } from "@/lib/email";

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
  const dbSession = await mongoose.startSession();
  let order: IOrder | null = null;
  try {
    await dbSession.withTransaction(async () => {
      const currentOrder = await Order.findById(id).session(dbSession);
      if (!currentOrder) return;
      order = currentOrder;
      const updatedAt = new Date();
      const trackingChanged =
        currentOrder.trackingDetails?.courierName !== (courierName || undefined) ||
        currentOrder.trackingDetails?.trackingNumber !== (trackingNumber || undefined) ||
        currentOrder.trackingDetails?.trackingUrl !== (trackingUrl || undefined) ||
        currentOrder.trackingDetails?.estimatedDeliveryAt?.toISOString().slice(0, 10) !== (estimatedDeliveryAt ? new Date(estimatedDeliveryAt).toISOString().slice(0, 10) : undefined);
      currentOrder.set("trackingDetails", {
        shippedAt: currentOrder.trackingDetails?.shippedAt,
        deliveredAt: currentOrder.trackingDetails?.deliveredAt,
        courierName: courierName || undefined,
        trackingNumber: trackingNumber || undefined,
        trackingUrl: trackingUrl || undefined,
        estimatedDeliveryAt: estimatedDeliveryAt || undefined,
        updatedAt,
      });
      const carrierUpdate = courierName ? `Courier updated: ${courierName}${trackingNumber ? ` (AWB: ${trackingNumber})` : ""}.` : "Shipment tracking details updated.";
      currentOrder.timeline.push({
        status: currentOrder.status,
        note: carrierUpdate,
        performedBy: session.user.name || session.user.email || "Admin",
        timestamp: updatedAt,
      });
      await currentOrder.save({ session: dbSession });
      order = currentOrder;
      if (trackingChanged && (trackingNumber || courierName)) await enqueueTrackingUpdateEmail(currentOrder, dbSession);
    });
  } finally {
    await dbSession.endSession();
  }
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return NextResponse.json({ success: true, order });
}
