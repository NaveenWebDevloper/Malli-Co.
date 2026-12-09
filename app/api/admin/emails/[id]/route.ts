import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { retryEmailOutboxJob } from "@/lib/email";

const ParamsSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) });
const ActionSchema = z.object({ action: z.literal("RETRY") });

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
  const params = ParamsSchema.safeParse(await context.params);
  if (!params.success) return NextResponse.json({ error: "Invalid email job ID" }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 }); }
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  const job = await retryEmailOutboxJob(params.data.id);
  if (!job) return NextResponse.json({ error: "Failed email job not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
