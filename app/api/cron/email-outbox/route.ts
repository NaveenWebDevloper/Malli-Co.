import { NextRequest, NextResponse } from "next/server";
import { processEmailOutbox } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized cron execution" }, { status: 401 });
  }
  try {
    const result = await processEmailOutbox(20);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Email outbox dispatcher failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Email dispatcher failed" }, { status: 503 });
  }
}
