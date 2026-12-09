import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Customer } from "@/models/Customer";
import { verifyUnsubscribeToken } from "@/lib/email";

export const dynamic = "force-dynamic";
const UnsubscribeSchema = z.object({ token: z.string().min(1).max(200) });

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
      payload = { token: new URL(request.url).searchParams.get("token") };
    } else {
      payload = await request.json();
    }
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = UnsubscribeSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const customerId = verifyUnsubscribeToken(parsed.data.token);
  if (!customerId) return NextResponse.json({ error: "Invalid preference token" }, { status: 400 });

  await connectDB();
  await Customer.updateOne({ _id: customerId }, { $set: { marketingConsent: false, marketingConsentAt: new Date() } });
  return NextResponse.json({ success: true });
}
