import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { getAdminEmailRecipients, updateAdminEmailRecipients } from "@/lib/settings";

export const dynamic = "force-dynamic";

const UpdateEmailSettingsSchema = z.object({
  recipients: z.array(z.string().trim().email()).max(20),
});

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
  }
  try {
    return NextResponse.json({ success: true, recipients: await getAdminEmailRecipients() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load email settings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }
  const parsed = UpdateEmailSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  try {
    const recipients = [...new Set(parsed.data.recipients.map((email) => email.toLowerCase()))];
    await updateAdminEmailRecipients(recipients);
    return NextResponse.json({ success: true, message: "Admin email recipients saved", recipients });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to save email settings" }, { status: 500 });
  }
}
