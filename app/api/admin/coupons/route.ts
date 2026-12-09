import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import { Coupon } from "@/models/Coupon";
import { CouponCreateSchema } from "@/lib/validations/discount";
import { sendNewCouponBroadcastEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

function computeCouponStatus(
  active: boolean,
  startsAt: Date | string,
  endsAt: Date | string,
  usageLimit?: number,
  usedCount?: number,
): "LIVE" | "SCHEDULED" | "ENDED" | "PAUSED" | "EXHAUSTED" {
  if (!active) return "PAUSED";
  if (typeof usageLimit === "number" && usageLimit > 0 && (usedCount || 0) >= usageLimit) {
    return "EXHAUSTED";
  }
  const now = Date.now();
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  if (start > now) return "SCHEDULED";
  if (end < now) return "ENDED";
  return "LIVE";
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
  }

  await connectDB();
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim();

  const query: Record<string, unknown> = {};
  if (search) {
    query.$or = [
      { code: { $regex: search, $options: "i" } },
      { title: { $regex: search, $options: "i" } },
    ];
  }

  const coupons = await Coupon.find(query).sort({ createdAt: -1 }).lean();

  const formatted = coupons.map((c) => ({
    id: c._id.toString(),
    code: c.code,
    title: c.title,
    description: c.description || "",
    kind: c.kind,
    value: c.value,
    maxDiscountPaise: c.maxDiscountPaise,
    minOrderPaise: c.minOrderPaise || 0,
    usageLimit: c.usageLimit,
    usedCount: c.usedCount || 0,
    startsAt: c.startsAt,
    endsAt: c.endsAt,
    active: c.active,
    status: computeCouponStatus(c.active, c.startsAt, c.endsAt, c.usageLimit, c.usedCount),
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));

  return NextResponse.json({
    success: true,
    coupons: formatted,
    total: formatted.length,
  });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = CouponCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  await connectDB();
  const data = parsed.data;

  const existing = await Coupon.findOne({ code: data.code }).lean();
  if (existing) {
    return NextResponse.json(
      { error: `Coupon code "${data.code}" already exists.` },
      { status: 409 },
    );
  }

  const created = await Coupon.create({
    code: data.code,
    title: data.title,
    description: data.description,
    kind: data.kind,
    value: data.value,
    maxDiscountPaise: data.maxDiscountPaise ?? undefined,
    minOrderPaise: data.minOrderPaise,
    usageLimit: data.usageLimit ?? undefined,
    usedCount: 0,
    startsAt: data.startsAt,
    endsAt: data.endsAt,
    active: data.active,
  });

  try {
    await sendNewCouponBroadcastEmail({
      couponId: created._id.toString(),
      title: created.title,
      code: created.code,
      description: created.description,
      kind: created.kind,
      value: created.value,
      startsAt: created.startsAt,
      endsAt: created.endsAt,
      active: created.active,
    });
  } catch (error) {
    console.warn("Could not enqueue coupon offer emails:", error);
  }

  return NextResponse.json(
    {
      success: true,
      coupon: {
        id: created._id.toString(),
        code: created.code,
        title: created.title,
      },
    },
    { status: 201 },
  );
}

