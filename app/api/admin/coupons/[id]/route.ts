import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import { Coupon } from "@/models/Coupon";
import { CouponUpdateSchema } from "@/lib/validations/discount";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
  }

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid coupon ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = CouponUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  await connectDB();
  const data = parsed.data;

  if (data.code) {
    const duplicate = await Coupon.findOne({ code: data.code, _id: { $ne: id } }).lean();
    if (duplicate) {
      return NextResponse.json(
        { error: `Coupon code "${data.code}" already exists.` },
        { status: 409 },
      );
    }
  }

  const setUpdate: Record<string, unknown> = {};
  const unsetUpdate: Record<string, string> = {};

  if (data.code !== undefined) setUpdate.code = data.code;
  if (data.title !== undefined) setUpdate.title = data.title;
  if (data.description !== undefined) setUpdate.description = data.description;
  if (data.kind !== undefined) setUpdate.kind = data.kind;
  if (data.value !== undefined) setUpdate.value = data.value;
  if (data.minOrderPaise !== undefined) setUpdate.minOrderPaise = data.minOrderPaise;
  if (data.startsAt !== undefined) setUpdate.startsAt = data.startsAt;
  if (data.endsAt !== undefined) setUpdate.endsAt = data.endsAt;
  if (data.active !== undefined) setUpdate.active = data.active;

  if (data.maxDiscountPaise === null) {
    unsetUpdate.maxDiscountPaise = "";
  } else if (data.maxDiscountPaise !== undefined) {
    setUpdate.maxDiscountPaise = data.maxDiscountPaise;
  }

  if (data.usageLimit === null) {
    unsetUpdate.usageLimit = "";
  } else if (data.usageLimit !== undefined) {
    setUpdate.usageLimit = data.usageLimit;
  }

  const updated = await Coupon.findByIdAndUpdate(
    id,
    {
      ...(Object.keys(setUpdate).length > 0 ? { $set: setUpdate } : {}),
      ...(Object.keys(unsetUpdate).length > 0 ? { $unset: unsetUpdate } : {}),
    },
    { new: true },
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    coupon: {
      id: updated._id.toString(),
      code: updated.code,
      active: updated.active,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
  }

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid coupon ID" }, { status: 400 });
  }

  await connectDB();
  const deleted = await Coupon.findByIdAndDelete(id).lean();
  if (!deleted) {
    return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}

