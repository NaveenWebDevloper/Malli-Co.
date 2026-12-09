import { NextResponse } from "next/server";
import { getStoreShippingSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getStoreShippingSettings();
    return NextResponse.json({
      success: true,
      settings,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load shipping settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

