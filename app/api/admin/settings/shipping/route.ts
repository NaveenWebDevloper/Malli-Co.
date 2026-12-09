import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  getStoreShippingSettings,
  updateStoreShippingSettings,
} from "@/lib/settings";
import { UpdateShippingSettingsSchema } from "@/lib/shipping";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin role required" },
      { status: 403 },
    );
  }

  try {
    const settings = await getStoreShippingSettings();
    return NextResponse.json({ success: true, settings });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load shipping settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin role required" },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = UpdateShippingSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    await updateStoreShippingSettings(parsed.data);
    const updated = await getStoreShippingSettings();

    revalidatePath("/");
    revalidatePath("/cart");
    revalidatePath("/checkout");
    revalidatePath("/terms");
    revalidatePath("/admin/shipping");
    revalidatePath("/admin/settings");
    revalidatePath("/product/[slug]", "page");

    return NextResponse.json({
      success: true,
      message: "Shipping charges updated successfully",
      settings: updated,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save shipping settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

