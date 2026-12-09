import crypto from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import type { ClientSession } from "mongoose";
import type { AnyBulkWriteOperation } from "mongoose";
import { z } from "zod";
import { formatCurrency } from "./currency.ts";
import { connectDB } from "./db.ts";
import { Customer } from "../models/Customer.ts";
import { EmailOutbox, type EmailTemplateKey, type IEmailOutbox } from "../models/EmailOutbox.ts";
import type { IOrder, OrderStatus } from "../models/Order.ts";
import { getAdminEmailRecipients } from "./settings.ts";

export type EmailPayload = Record<string, unknown>;
export interface NewSaleEmailPayload { name: string; slug: string; discountSummary?: string; description?: string; startsAt?: Date | string; endsAt?: Date | string; campaignId?: string; active?: boolean; }
export interface NewCollectionEmailPayload { title: string; slug: string; subtitle?: string; description?: string; collectionId?: string; active?: boolean; }
export interface NewCouponEmailPayload { title: string; code: string; description?: string; kind: "PERCENT" | "FLAT"; value: number; startsAt: Date | string; endsAt: Date | string; couponId: string; active: boolean; }

const SmtpEnvironmentSchema = z.object({
  SMTP_HOST: z.string().trim().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535),
  SMTP_USER: z.string().trim().min(1),
  SMTP_PASS: z.string().min(1),
  EMAIL_FROM: z.string().trim().min(3),
  SMTP_SECURE: z.enum(["true", "false"]).optional(),
});

type RenderedEmail = { subject: string; html: string; text: string; marketing: boolean };
let cachedTransport: { key: string; transport: Transporter } | null = null;

function getAppUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "https://malliandco.com").replace(/\/$/, "");
}

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}

function getString(payload: EmailPayload, key: string, fallback = "") {
  const value = payload[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : fallback;
}

function getArray(payload: EmailPayload, key: string): EmailPayload[] {
  return Array.isArray(payload[key]) ? payload[key].filter((item): item is EmailPayload => Boolean(item) && typeof item === "object") : [];
}

function subjectFor(template: EmailTemplateKey, payload: EmailPayload): string {
  const order = getString(payload, "orderNumber");
  const title = getString(payload, "title", "Malli & Co.");
  switch (template) {
    case "ORDER_PAID_CUSTOMER": return `Order confirmed — #${order} | Malli & Co.`;
    case "ORDER_PAID_ADMIN": return `New paid order — #${order}`;
    case "ORDER_STATUS_CUSTOMER": return `Order #${order} update: ${getString(payload, "status")}`;
    case "ORDER_TRACKING_CUSTOMER": return `Shipment details for order #${order}`;
    case "UPI_SUBMITTED_ADMIN": return `UPI payment needs review — #${order}`;
    case "WELCOME_CUSTOMER": return "Welcome to Malli & Co.";
    case "OFFER_CUSTOMER": return `${title} — an update from Malli & Co.`;
  }
}

function renderEmail(template: EmailTemplateKey, payload: EmailPayload): RenderedEmail {
  const appUrl = getAppUrl();
  const isMarketing = template === "OFFER_CUSTOMER";
  const title = getString(payload, "title", template === "WELCOME_CUSTOMER" ? "Welcome to Malli & Co." : "An update on your order");
  const preheader = getString(payload, "preheader", title);
  const message = getString(payload, "message");
  const orderNumber = getString(payload, "orderNumber");
  const linkUrl = getString(payload, "linkUrl", appUrl);
  const linkLabel = getString(payload, "linkLabel", "Visit Malli & Co.");
  const rows = getArray(payload, "items");
  const facts = getArray(payload, "facts");
  const moneyRows = getArray(payload, "moneyRows");
  const itemRows = rows.map((item) => `<tr><td style="padding:10px 8px;border-bottom:1px solid #e8edf3;color:#26354d;font-size:13px">${escapeHtml(item.name)}<br><span style="font-size:11px;color:#718096">${escapeHtml(item.sku)}</span></td><td style="padding:10px 8px;border-bottom:1px solid #e8edf3;text-align:center;color:#26354d">${escapeHtml(item.quantity)}</td><td style="padding:10px 8px;border-bottom:1px solid #e8edf3;text-align:right;color:#10264B;font-weight:700">${escapeHtml(formatCurrency(Number(item.amountPaise) || 0))}</td></tr>`).join("");
  const factRows = [...facts, ...moneyRows].map((fact) => `<tr><td style="padding:6px 0;color:#65748b;font-size:12px">${escapeHtml(fact.label)}</td><td style="padding:6px 0;text-align:right;color:#10264B;font-size:12px;font-weight:600">${escapeHtml(fact.value ?? (typeof fact.amountPaise === "number" ? formatCurrency(fact.amountPaise) : ""))}</td></tr>`).join("");
  const tracking = getString(payload, "trackingNumber");
  const trackingBlock = tracking ? `<div style="margin:20px 0;padding:16px;border:1px solid #e3e8ef;border-radius:10px;background:#f8fafc"><div style="font-size:10px;color:#6b778c;letter-spacing:1px;text-transform:uppercase">${escapeHtml(getString(payload, "courierName", "Courier"))} · Tracking / AWB</div><div style="margin-top:6px;font-family:monospace;font-size:16px;color:#10264B;font-weight:700">${escapeHtml(tracking)}</div></div>` : "";
  const logoUrl = `${appUrl}/images/logo-desktop.png`;
  const unsubscribe = isMarketing ? `<p style="margin:18px 0 0;font-size:11px;color:#68758a">You received this offer because you opted in to Malli &amp; Co. marketing email. <a href="${escapeHtml(getString(payload, "preferencesUrl"))}" style="color:#10264B">Unsubscribe or manage preferences</a>.</p>` : "";
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(subjectFor(template, payload))}</title></head><body style="margin:0;background:#f3f5f8;font-family:Arial,Helvetica,sans-serif;color:#26354d"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f5f8;padding:28px 12px"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#fff;border:1px solid #e1e6ee;border-radius:16px;overflow:hidden"><tr><td align="center" style="padding:22px 24px;background:#10264B;border-bottom:4px solid #F5B817"><a href="${escapeHtml(appUrl)}" style="display:inline-block;background:#fff;border-radius:10px;padding:5px 10px"><img src="${escapeHtml(logoUrl)}" alt="Malli &amp; Co." width="230" style="display:block;width:230px;max-width:100%;height:auto;border:0"></a></td></tr><tr><td style="padding:32px 30px"><p style="margin:0 0 8px;color:#a77d00;font-size:10px;font-weight:700;letter-spacing:1.7px;text-transform:uppercase">${isMarketing ? "A Malli & Co. private client update" : "Malli & Co. customer care"}</p><h1 style="margin:0 0 14px;font-size:23px;line-height:1.3;color:#10264B">${escapeHtml(title)}</h1>${message ? `<p style="margin:0 0 20px;font-size:14px;line-height:1.7;color:#526176">${escapeHtml(message)}</p>` : ""}${orderNumber ? `<p style="margin:0 0 18px;font-size:12px;color:#66748a">Order reference <strong style="color:#10264B">#${escapeHtml(orderNumber)}</strong></p>` : ""}${factRows ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;padding:12px 16px;background:#f7f9fc;border-radius:10px">${factRows}</table>` : ""}${itemRows ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0"><thead><tr><th align="left" style="padding:8px;color:#758197;font-size:10px;text-transform:uppercase">Item</th><th style="padding:8px;color:#758197;font-size:10px;text-transform:uppercase">Qty</th><th align="right" style="padding:8px;color:#758197;font-size:10px;text-transform:uppercase">Amount</th></tr></thead><tbody>${itemRows}</tbody></table>` : ""}${trackingBlock}<div style="margin:26px 0;text-align:center"><a href="${escapeHtml(linkUrl)}" style="display:inline-block;background:#10264B;border-bottom:3px solid #F5B817;border-radius:999px;padding:13px 24px;color:#fff;font-size:12px;font-weight:700;text-decoration:none">${escapeHtml(linkLabel)}</a></div>${unsubscribe}</td></tr><tr><td style="padding:20px 24px;background:#f7f9fc;border-top:1px solid #e7ebf1;text-align:center;color:#718096;font-size:10px;line-height:1.7">Malli &amp; Co. Luxury Apparel Private Limited<br>GSTIN: 36AAECM5544J1Z8 · <a href="mailto:care@malliandco.com" style="color:#10264B">care@malliandco.com</a><br>Hyderabad, Telangana, India</td></tr></table></td></tr></table></body></html>`;
  const text = [title, message, orderNumber ? `Order #${orderNumber}` : "", ...facts.map((fact) => `${String(fact.label || "")}: ${String(fact.value || "")}`), ...rows.map((item) => `${String(item.name || "Item")} × ${String(item.quantity || 1)} — ${formatCurrency(Number(item.amountPaise) || 0)}`), tracking ? `${getString(payload, "courierName", "Courier")} AWB: ${tracking}` : "", `${linkLabel}: ${linkUrl}`, isMarketing ? `Manage preferences: ${getString(payload, "preferencesUrl")}` : ""].filter(Boolean).join("\n\n");
  return { subject: subjectFor(template, payload), html, text, marketing: isMarketing };
}

function smtpConfig() {
  const parsed = SmtpEnvironmentSchema.safeParse(process.env);
  if (!parsed.success) throw new Error(`SMTP is not configured: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
  const env = parsed.data;
  const passwordHash = crypto.createHash("sha256").update(env.SMTP_PASS).digest("hex");
  const key = `${env.SMTP_HOST}:${env.SMTP_PORT}:${env.SMTP_USER}:${env.SMTP_SECURE || ""}:${passwordHash}`;
  if (!cachedTransport || cachedTransport.key !== key) {
    cachedTransport = {
      key,
      transport: nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE ? env.SMTP_SECURE === "true" : env.SMTP_PORT === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
      }),
    };
  }
  return { env, transport: cachedTransport.transport };
}

export async function enqueueEmail(input: {
  idempotencyKey: string;
  template: EmailTemplateKey;
  recipientEmail: string;
  recipientName?: string;
  payload: EmailPayload;
  nextAttemptAt?: Date;
  expiresAt?: Date;
  session?: ClientSession;
}): Promise<boolean> {
  const recipientEmail = input.recipientEmail.trim().toLowerCase();
  if (!z.string().email().safeParse(recipientEmail).success) return false;
  await connectDB();
  const result = await EmailOutbox.updateOne(
    { idempotencyKey: input.idempotencyKey },
    { $setOnInsert: {
      idempotencyKey: input.idempotencyKey,
      template: input.template,
      recipientEmail,
      recipientName: input.recipientName,
      payload: input.payload,
      status: "QUEUED",
      attempts: 0,
      nextAttemptAt: input.nextAttemptAt || new Date(),
      expiresAt: input.expiresAt,
    } },
    { upsert: true, ...(input.session ? { session: input.session } : {}) },
  );
  return result.upsertedCount === 1;
}

async function enqueueAdmins(template: "ORDER_PAID_ADMIN" | "UPI_SUBMITTED_ADMIN", key: string, payload: EmailPayload, customerName?: string, session?: ClientSession) {
  const recipients = (await getAdminEmailRecipients()).filter((email) => z.string().email().safeParse(email).success);
  if (!recipients.length) console.warn("[Email] ADMIN_NOTIFICATION_EMAILS is not configured; admin alert was not queued.");
  for (const recipient of recipients) await enqueueEmail({ idempotencyKey: `${key}:admin:${recipient}`, template, recipientEmail: recipient, recipientName: "Malli & Co. Admin", payload, session });
}

function orderItems(order: IOrder) {
  return order.items.map((item) => ({ name: item.nameSnapshot, sku: item.skuSnapshot, quantity: item.qty, amountPaise: (item.finalPricePaise ?? item.priceSnapshotPaise) * item.qty }));
}
function orderFacts(order: IOrder) {
  const facts = [
    { label: "Order date", value: new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(order.createdAt)) },
    { label: "Payment", value: `${order.paymentMethod === "MANUAL_UPI" ? "Manual UPI" : "Razorpay Online"} · ${order.paymentStatus}` },
    { label: "Shipping", value: order.shippingMethod === "EXPRESS" ? "Express Priority" : "Standard" },
    { label: "Delivering to", value: [order.shippingAddress.street, order.shippingAddress.landmark, order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.postalCode].filter(Boolean).join(", ") },
    { label: "Order total", amountPaise: order.totals.totalPaise },
  ];
  if (order.trackingDetails?.estimatedDeliveryAt) {
    facts.splice(3, 0, { label: "Estimated delivery", value: new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(order.trackingDetails.estimatedDeliveryAt) });
  }
  return facts;
}
function orderPayload(order: IOrder, additions: EmailPayload = {}): EmailPayload {
  const orderUrl = `${getAppUrl()}/account/orders/${encodeURIComponent(order.orderNumber)}`;
  return {
    orderNumber: order.orderNumber,
    title: "Your Malli & Co. order is confirmed",
    preheader: `Payment confirmed for order ${order.orderNumber}`,
    message: `Hello ${order.shippingAddress.name}, your payment is confirmed. We’re preparing your garments with care. You can follow each update from your order details page.`,
    linkUrl: orderUrl,
    linkLabel: "View order & track delivery",
    items: orderItems(order),
    facts: orderFacts(order),
    moneyRows: [
      { label: "Merchandise subtotal", amountPaise: order.totals.subtotalPaise },
      ...(order.totals.discountPaise > 0 ? [{ label: "Promotional savings", value: `−${formatCurrency(order.totals.discountPaise)}` }] : []),
      { label: "Shipping", value: order.totals.shippingPaise === 0 ? "Complimentary" : formatCurrency(order.totals.shippingPaise) },
      { label: "GST included", amountPaise: order.totals.taxPaise },
      { label: "Total paid", amountPaise: order.totals.totalPaise },
    ],
    customerName: order.shippingAddress.name,
    ...additions,
  };
}

export async function enqueueOrderPaidEmails(order: IOrder, session?: ClientSession) {
  await connectDB();
  const customer = await Customer.findById(order.customerId).select("name email").session(session || null).lean();
  const customerEmail = order.customerEmail || customer?.email;
  const key = `order:${order.orderNumber}:paid`;
  const customerPayload = orderPayload(order);
  if (customerEmail) await enqueueEmail({ idempotencyKey: `${key}:customer`, template: "ORDER_PAID_CUSTOMER", recipientEmail: customerEmail, recipientName: customer?.name || order.shippingAddress.name, payload: customerPayload, session });
  const adminPayload = orderPayload(order, { title: `New paid order #${order.orderNumber}`, message: `Payment has been confirmed for ${order.shippingAddress.name}.`, linkUrl: `${getAppUrl()}/admin/orders/${String(order._id)}`, linkLabel: "Review order" });
  await enqueueAdmins("ORDER_PAID_ADMIN", key, adminPayload, customer?.name, session);
}

const statusCopy: Record<OrderStatus, string> = {
  PENDING: "Your order is awaiting payment confirmation.", PAID: "Your payment is confirmed and your garments are being prepared.", CONFIRMED: "Your order is confirmed and is being prepared.", PACKED: "Your garments passed quality checks and are ready for dispatch.", SHIPPED: "Your order has shipped and is on its way.", DELIVERED: "Your order has been delivered. Thank you for shopping with Malli & Co.", CANCELLED: "Your order has been cancelled.", RETURNED: "Your return has been received.",
};

export async function enqueueOrderStatusEmail(order: IOrder, status: OrderStatus, note: string | undefined, eventId: string, session?: ClientSession) {
  await connectDB();
  const customer = await Customer.findById(order.customerId).select("name email").session(session || null).lean();
  const customerEmail = order.customerEmail || customer?.email;
  if (!customerEmail) return;
  const titleByStatus: Record<OrderStatus, string> = { PENDING: "Payment update", PAID: "Payment confirmed", CONFIRMED: "Order confirmed", PACKED: "Your order is packed", SHIPPED: "Your order is on its way", DELIVERED: "Your order was delivered", CANCELLED: "Order cancelled", RETURNED: "Return update" };
  const payload = orderPayload(order, { title: titleByStatus[status], message: note || statusCopy[status], status, trackingNumber: order.trackingDetails?.trackingNumber, courierName: order.trackingDetails?.courierName, linkLabel: "View order details" });
  await enqueueEmail({ idempotencyKey: `order:${order.orderNumber}:status:${eventId}:customer`, template: "ORDER_STATUS_CUSTOMER", recipientEmail: customerEmail, recipientName: customer?.name || order.shippingAddress.name, payload, session });
}

export async function enqueueTrackingUpdateEmail(order: IOrder, session?: ClientSession) {
  await connectDB();
  const customer = await Customer.findById(order.customerId).select("name email").session(session || null).lean();
  const customerEmail = order.customerEmail || customer?.email;
  if (!customerEmail) return;
  const eventId = order.trackingDetails?.updatedAt?.toISOString() || new Date().toISOString();
  await enqueueEmail({
    idempotencyKey: `order:${order.orderNumber}:tracking:${eventId}:customer`,
    template: "ORDER_TRACKING_CUSTOMER",
    recipientEmail: customerEmail,
    recipientName: customer?.name || order.shippingAddress.name,
    payload: orderPayload(order, { title: "Shipment details updated", message: `Your order${order.trackingDetails?.courierName ? ` is with ${order.trackingDetails.courierName}` : " shipment details have been updated"}.`, trackingNumber: order.trackingDetails?.trackingNumber, courierName: order.trackingDetails?.courierName, linkLabel: "Track your package" }),
    session,
  });
}

export async function enqueueUpiReviewEmail(order: IOrder, session?: ClientSession) {
  await connectDB();
  const customer = await Customer.findById(order.customerId).select("name email").session(session || null).lean();
  const payload = orderPayload(order, { title: `UPI payment review for #${order.orderNumber}`, message: `${customer?.name || order.shippingAddress.name} submitted UPI reference ${order.paymentDetails?.upiTransactionId || "(not provided)"} for ${formatCurrency(order.totals.totalPaise)}.`, linkUrl: `${getAppUrl()}/admin/orders/${String(order._id)}`, linkLabel: "Review payment", facts: [{ label: "UPI reference", value: order.paymentDetails?.upiTransactionId || "Not provided" }, { label: "Amount", amountPaise: order.totals.totalPaise }] });
  await enqueueAdmins("UPI_SUBMITTED_ADMIN", `order:${order.orderNumber}:upi:${order.paymentDetails?.upiSubmittedAt?.getTime() || Date.now()}`, payload, customer?.name, session);
}

export async function enqueueWelcomeEmail(customer: { _id: { toString(): string }; name: string; email: string }) {
  await enqueueEmail({ idempotencyKey: `customer:${customer._id.toString()}:welcome`, template: "WELCOME_CUSTOMER", recipientEmail: customer.email, recipientName: customer.name, payload: { title: `Welcome, ${customer.name}`, message: "Your account is ready. Explore the latest Malli & Co. collection and keep your orders in one place.", linkUrl: `${getAppUrl()}/account`, linkLabel: "Visit your account" } });
}

export async function sendNewSaleBroadcastEmail(payload: NewSaleEmailPayload) {
  const discount = payload.discountSummary || "Discover the latest Malli & Co. offer.";
  return queueOfferBroadcast({ id: payload.campaignId || payload.slug, title: payload.name, description: [discount, payload.description].filter(Boolean).join(" · "), url: `${getAppUrl()}/sale/${encodeURIComponent(payload.slug)}`, startsAt: payload.startsAt, endsAt: payload.endsAt, active: payload.active ?? true });
}
export async function sendNewCollectionBroadcastEmail(payload: NewCollectionEmailPayload) {
  return queueOfferBroadcast({ id: payload.collectionId || payload.slug, title: payload.title, description: [payload.subtitle, payload.description].filter(Boolean).join(" · "), url: `${getAppUrl()}/collections/${encodeURIComponent(payload.slug)}`, active: payload.active ?? true });
}
export async function sendNewCouponBroadcastEmail(payload: NewCouponEmailPayload) {
  const discount = payload.kind === "PERCENT" ? `${payload.value}% off` : `${formatCurrency(payload.value)} off`;
  return queueOfferBroadcast({ id: payload.couponId, title: payload.title, description: [discount, payload.code, payload.description].filter(Boolean).join(" · "), url: `${getAppUrl()}/men`, startsAt: payload.startsAt, endsAt: payload.endsAt, active: payload.active });
}

async function queueOfferBroadcast(input: { id: string; title: string; description?: string; url: string; startsAt?: Date | string; endsAt?: Date | string; active: boolean }) {
  if (!input.active) return { success: true, recipientCount: 0, queuedCount: 0 };
  await connectDB();
  const startsAt = input.startsAt ? new Date(input.startsAt) : new Date();
  const endsAt = input.endsAt ? new Date(input.endsAt) : undefined;
  const customers = await Customer.find({ role: "CUSTOMER", marketingConsent: true }).select("_id name email").lean();
  const now = new Date();
  const operations: AnyBulkWriteOperation<IEmailOutbox>[] = customers.filter((customer) => z.string().email().safeParse(customer.email).success).map((customer) => {
    const token = createUnsubscribeToken(customer._id.toString());
    const preferencesUrl = `${getAppUrl()}/email-preferences?token=${encodeURIComponent(token)}`;
    return { updateOne: { filter: { idempotencyKey: `offer:${input.id}:customer:${customer._id.toString()}` }, update: { $setOnInsert: { idempotencyKey: `offer:${input.id}:customer:${customer._id.toString()}`, template: "OFFER_CUSTOMER" as const, recipientEmail: customer.email.toLowerCase(), recipientName: customer.name, payload: { title: input.title, message: input.description || "Explore what’s new at Malli & Co.", linkUrl: input.url, linkLabel: "Explore the offer", preferencesUrl, unsubscribeToken: token, startsAt: startsAt.toISOString(), ...(endsAt ? { endsAt: endsAt.toISOString() } : {}) }, status: "QUEUED" as const, attempts: 0, nextAttemptAt: startsAt > now ? startsAt : now, ...(endsAt ? { expiresAt: endsAt } : {}) } }, upsert: true } };
  });
  let queuedCount = 0;
  for (let i = 0; i < operations.length; i += 500) {
    const result = await EmailOutbox.bulkWrite(operations.slice(i, i + 500), { ordered: false });
    queuedCount += result.upsertedCount;
  }
  return { success: true, recipientCount: customers.length, queuedCount };
}

export function createUnsubscribeToken(customerId: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is required to create email preference links");
  const signature = crypto.createHmac("sha256", secret).update(`malli-unsubscribe:${customerId}`).digest("base64url");
  return `${customerId}.${signature}`;
}
export function verifyUnsubscribeToken(token: string) {
  const [customerId, signature, extra] = token.split(".");
  if (!customerId || !signature || extra || !/^[a-f\d]{24}$/i.test(customerId)) return null;
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  const expected = crypto.createHmac("sha256", secret).update(`malli-unsubscribe:${customerId}`).digest();
  let actual: Buffer;
  try { actual = Buffer.from(signature, "base64url"); } catch { return null; }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected) ? customerId : null;
}

function messageIdFor(job: IEmailOutbox) {
  const digest = crypto.createHash("sha256").update(job.idempotencyKey).digest("hex").slice(0, 32);
  return `<${digest}@malliandco.com>`;
}

async function deliver(job: IEmailOutbox) {
  const { env, transport } = smtpConfig();
  const rendered = renderEmail(job.template, job.payload);
  const appUrl = getAppUrl();
  const unsubscribeToken = rendered.marketing ? getString(job.payload, "unsubscribeToken") : "";
  const unsubscribeEndpoint = unsubscribeToken ? `${appUrl}/api/email/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}` : undefined;
  const headers: Record<string, string> = { "X-Entity-Ref-ID": job.idempotencyKey };
  if (unsubscribeEndpoint) {
    headers["List-Unsubscribe"] = `<${unsubscribeEndpoint}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  const info = await transport.sendMail({
    from: env.EMAIL_FROM,
    to: job.recipientEmail,
    replyTo: "care@malliandco.com",
    subject: rendered.subject.replace(/[\r\n]+/g, " ").slice(0, 160),
    html: rendered.html,
    text: rendered.text,
    messageId: messageIdFor(job),
    headers,
  });
  return String(info.messageId || messageIdFor(job));
}

export async function processEmailOutbox(limit = 20) {
  await connectDB();
  smtpConfig(); // Fail before claiming jobs if mail credentials are missing.
  const now = new Date();
  await EmailOutbox.updateMany({ status: "PROCESSING", lockedAt: { $lt: new Date(now.getTime() - 10 * 60_000) } }, { $set: { status: "QUEUED", nextAttemptAt: now }, $unset: { lockedAt: 1 } });
  await EmailOutbox.updateMany({ status: "QUEUED", expiresAt: { $lte: now } }, { $set: { status: "SKIPPED", lastError: "Offer expired before the email was sent." } });
  const retryMinutes = [1, 5, 15, 60, 180];
  let sent = 0;
  let failed = 0;
  const skipped = 0;
  for (let index = 0; index < Math.max(1, Math.min(limit, 50)); index += 1) {
    const job = await EmailOutbox.findOneAndUpdate(
      { status: "QUEUED", nextAttemptAt: { $lte: new Date() }, $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }] },
      { $set: { status: "PROCESSING", lockedAt: new Date() }, $inc: { attempts: 1 } },
      { new: true, sort: { nextAttemptAt: 1, createdAt: 1 } },
    );
    if (!job) break;
    try {
      const messageId = await deliver(job);
      await EmailOutbox.updateOne({ _id: job._id, status: "PROCESSING" }, { $set: { status: "SENT", messageId, sentAt: new Date() }, $unset: { lockedAt: 1, lastError: 1 } });
      sent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 1000) : "Mail delivery failed";
      const terminal = job.attempts >= 6;
      await EmailOutbox.updateOne({ _id: job._id, status: "PROCESSING" }, { $set: { status: terminal ? "FAILED" : "QUEUED", nextAttemptAt: new Date(Date.now() + (retryMinutes[Math.min(job.attempts - 1, retryMinutes.length - 1)] || 180) * 60_000), lastError: message }, $unset: { lockedAt: 1 } });
      if (terminal) failed += 1;
    }
  }
  return { sent, failed, skipped, processed: sent + failed };
}

export async function retryEmailOutboxJob(id: string) {
  await connectDB();
  return EmailOutbox.findOneAndUpdate({ _id: id, status: "FAILED" }, { $set: { status: "QUEUED", attempts: 0, nextAttemptAt: new Date() }, $unset: { lastError: 1, lockedAt: 1 } }, { new: true });
}

export function getEmailTemplatePreview(template: EmailTemplateKey, payload: EmailPayload) {
  return renderEmail(template, payload);
}
