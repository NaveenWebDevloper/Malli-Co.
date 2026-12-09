import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import { EmailOutbox } from "@/models/EmailOutbox";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
  await connectDB();
  const [emails, queued, failed, sent] = await Promise.all([
    EmailOutbox.find().sort({ createdAt: -1 }).limit(100).select("template recipientEmail recipientName status attempts nextAttemptAt sentAt lastError createdAt").lean(),
    EmailOutbox.countDocuments({ status: "QUEUED" }),
    EmailOutbox.countDocuments({ status: "FAILED" }),
    EmailOutbox.countDocuments({ status: "SENT" }),
  ]);
  return NextResponse.json({ emails: emails.map((email) => ({ ...email, _id: email._id.toString() })), counts: { queued, failed, sent } });
}
