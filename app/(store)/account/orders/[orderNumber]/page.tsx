import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import { Order } from "@/models/Order";
import { formatCurrency } from "@/lib/currency";
import { getStoreShippingSettings } from "@/lib/settings";
import { COMPANY_GST_INFO } from "@/lib/constants";
import { computeTrackingStage } from "@/lib/order-tracking";
import { OrderPaymentRetryButton } from "@/components/store/OrderPaymentRetryButton";
import { BuyAgainButton, CopyTrackingButton, PrintInvoiceButton } from "@/components/store/OrderTrackingView";

export const metadata: Metadata = {
  title: "Order Details | Malli & Co.",
  description: "Track your Malli & Co. order and review your purchase details.",
  robots: { index: false, follow: false },
};

const dateLabel = (date: Date | string, options: Intl.DateTimeFormatOptions = { dateStyle: "medium" }) =>
  new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "Asia/Kolkata" }).format(new Date(date));

function addBusinessDays(start: Date, days: number) {
  const date = new Date(start);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) added += 1;
  }
  return date;
}

export default async function CustomerOrderDetailPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(`/login?callbackUrl=/account/orders/${encodeURIComponent(orderNumber)}`);
  await connectDB();

  const [order, shippingSettings] = await Promise.all([
    Order.findOne({ orderNumber }).populate("items.productId", "slug images").lean(),
    getStoreShippingSettings(),
  ]);
  if (!order) notFound();

  const isOwner = order.customerId?.toString() === session.user.id;
  const isAdmin = session.user.role === "ADMIN";
  if (!isOwner && !isAdmin) {
    return <div className="mx-auto my-20 max-w-md space-y-4 rounded-2xl border border-neutral-200 bg-white p-8 text-center"><h1 className="text-xl font-bold text-[#10264B]">Access Denied</h1><p className="text-sm text-neutral-500">You do not have permission to view this order.</p><Link href="/account" className="inline-block rounded-full bg-[#10264B] px-6 py-2.5 text-xs font-bold text-white">Return to My Account</Link></div>;
  }

  const isPaid = order.paymentStatus === "PAID";
  const merchandiseMrpPaise = order.items.reduce((sum, item) => sum + (item.compareAtPricePaise || item.basePricePaise || item.priceSnapshotPaise) * item.qty, 0);
  const isManualUpi = order.paymentMethod === "MANUAL_UPI" || Boolean(order.paymentDetails?.upiTransactionId);
  const stage = computeTrackingStage(order.status, order.paymentStatus, order.shippingAddress.city);
  const shippingWindow = order.shippingMethod === "EXPRESS" ? shippingSettings.expressDeliveryText : shippingSettings.estimatedDeliveryText;
  const minDays = order.shippingMethod === "EXPRESS" ? 1 : 3;
  const maxDays = order.shippingMethod === "EXPRESS" ? 2 : 5;
  const estimatedRange = `${dateLabel(addBusinessDays(new Date(order.createdAt), minDays))} – ${dateLabel(addBusinessDays(new Date(order.createdAt), maxDays))}`;
  const deliveryEstimate = order.trackingDetails?.estimatedDeliveryAt
    ? dateLabel(order.trackingDetails.estimatedDeliveryAt, { dateStyle: "long" })
    : `${estimatedRange} · ${shippingWindow}`;
  const paymentReference = order.paymentDetails?.razorpayPaymentId || order.paymentDetails?.upiTransactionId;
  const safeReference = order.paymentDetails?.upiTransactionId && order.paymentStatus !== "PAID"
    ? `••••${order.paymentDetails.upiTransactionId.slice(-4)}` : paymentReference;
  const sortedTimeline = [...(order.timeline || [])].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  const steps = ["Order Placed", "Payment Confirmed", "Packed", "Shipped", "Delivered"];
  const stepIndex = stage.stageIndex ?? -1;

  return (
    <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 font-sans text-[#10264B] sm:px-6 sm:py-12 lg:px-8">
      <style>{`@media print { body { background: white !important; } header, footer, nav, .print-hidden { display: none !important; } main { max-width: none !important; padding: 0 !important; } section, article { break-inside: avoid; box-shadow: none !important; } }`}</style>
      <nav aria-label="Breadcrumb" className="print-hidden flex flex-wrap items-center gap-2 text-xs text-neutral-500"><Link href="/account" className="hover:text-[#10264B]">My Account</Link><span>›</span><Link href="/account#order-history" className="hover:text-[#10264B]">Order History</Link><span>›</span><span className="font-semibold text-[#10264B]">Order #{order.orderNumber}</span></nav>

      <header className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end">
        <div><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.22em] text-[#9A7400]">Your Malli &amp; Co. order</p><h1 className="text-3xl font-extrabold tracking-tight text-[#10264B]">Order Details</h1><p className="mt-2 text-sm text-neutral-600">Ordered on {dateLabel(order.createdAt, { dateStyle: "long" })} <span className="mx-1.5 text-neutral-300">|</span> Order #{order.orderNumber}</p></div>
        <div className="print-hidden flex flex-wrap items-center gap-2"><span className="rounded-full border border-[#F5B817]/50 bg-[#FFF8DB] px-3 py-2 text-xs font-bold text-[#10264B]">{order.shippingMethod === "EXPRESS" ? "Express Priority" : "Standard Delivery"}</span><PrintInvoiceButton /><Link href="/account" className="rounded-full bg-[#10264B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1B36]">Back to Orders</Link></div>
      </header>

      {!isPaid && order.status === "PENDING" && <section className="print-hidden flex flex-col justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center"><div><h2 className="text-sm font-bold text-amber-950">Payment Pending Confirmation</h2><p className="mt-1 text-xs text-amber-800">Your garments will be prepared once payment is confirmed.</p></div>{isManualUpi ? <Link href={`/checkout/payment/${encodeURIComponent(order.orderNumber)}`} className="rounded-xl bg-[#10264B] px-5 py-3 text-center text-xs font-bold text-white">Complete UPI Payment →</Link> : <OrderPaymentRetryButton orderNumber={order.orderNumber} razorpayOrderId={order.paymentDetails?.razorpayOrderId} keyId={process.env.RAZORPAY_KEY_ID} amountPaise={order.totals.totalPaise} customer={{ name: order.shippingAddress.name, email: order.shippingAddress.phone || "", phone: order.shippingAddress.phone }} />}</section>}

      <section className="grid overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm md:grid-cols-3 md:divide-x md:divide-neutral-200">
        <article className="p-5 sm:p-6"><h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-neutral-500">Shipping Address</h2><p className="text-sm font-bold text-neutral-900">{order.shippingAddress.name}</p><div className="mt-1 space-y-0.5 text-sm leading-6 text-neutral-600"><p>{order.shippingAddress.street}</p>{order.shippingAddress.landmark && <p>{order.shippingAddress.landmark}</p>}<p>{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}</p><p>India</p><p className="pt-1">Phone: {order.shippingAddress.phone}</p></div></article>
        <article className="border-t border-neutral-200 p-5 sm:p-6 md:border-t-0"><h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-neutral-500">Payment &amp; Billing</h2><div className="space-y-3 text-sm"><p className="font-semibold text-neutral-900">{isManualUpi ? "Manual UPI" : "Razorpay Online"}</p><p><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${order.paymentStatus === "PAID" ? "bg-emerald-50 text-emerald-800" : order.paymentStatus === "REFUNDED" ? "bg-violet-50 text-violet-800" : order.paymentStatus === "FAILED" ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-800"}`}>{order.paymentStatus === "PAID" ? "Paid" : order.paymentStatus === "REFUNDED" ? "Refunded" : order.paymentStatus === "FAILED" ? "Failed" : "Pending"}</span></p>{safeReference && <p className="text-xs text-neutral-500">Transaction reference <span className="ml-1 font-mono text-neutral-800">{safeReference}</span></p>}<p className="border-t border-neutral-100 pt-3 text-[11px] leading-5 text-neutral-500">GST included in order total.<br />GSTIN: {COMPANY_GST_INFO.gstin}</p></div></article>
        <article className="border-t border-neutral-200 p-5 sm:p-6 md:border-t-0"><h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-neutral-500">Order Summary</h2><div className="space-y-2.5 text-xs text-neutral-600"><div className="flex justify-between gap-3"><span>Merchandise Subtotal</span><span className="text-right">{merchandiseMrpPaise > order.totals.subtotalPaise && <span className="mr-2 text-neutral-400 line-through">{formatCurrency(merchandiseMrpPaise)}</span>}{formatCurrency(order.totals.subtotalPaise)}</span></div>{order.totals.discountPaise > 0 && <div className="flex justify-between gap-3 text-emerald-700"><span>Promotional Savings {order.totals.couponCode && <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 font-mono">{order.totals.couponCode}</span>}</span><span>−{formatCurrency(order.totals.discountPaise)}</span></div>}<div className="flex justify-between gap-3"><span>Shipping · {order.shippingMethod === "EXPRESS" ? "Express" : "Standard"}</span><span>{order.totals.shippingPaise === 0 ? "Complimentary" : formatCurrency(order.totals.shippingPaise)}</span></div><div className="flex justify-between gap-3"><span>GST (5% included)</span><span>{formatCurrency(order.totals.taxPaise)}</span></div><div className="flex justify-between border-t border-neutral-200 pt-3 text-sm font-extrabold text-[#10264B]"><span>Grand Total</span><span>{formatCurrency(order.totals.totalPaise)}</span></div></div></article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <div className={`px-5 py-5 sm:px-7 ${stage.terminal ? "bg-neutral-50" : "bg-[#F7F9FC]"}`}><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><p className="text-lg font-extrabold tracking-tight text-[#10264B]">{stage.headline}</p><p className="mt-1 text-sm text-neutral-600">{stage.description}</p></div>{!stage.terminal && <div className="rounded-xl border border-[#F5B817]/40 bg-white px-4 py-3 sm:text-right"><p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">{order.status === "DELIVERED" ? "Delivered" : "Estimated delivery"}</p><p className="mt-1 text-sm font-bold text-[#10264B]">{order.status === "DELIVERED" && order.trackingDetails?.deliveredAt ? dateLabel(order.trackingDetails.deliveredAt, { dateStyle: "long" }) : deliveryEstimate}</p></div>}</div>
          {order.trackingDetails?.trackingNumber && <div className="mt-5 flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Courier partner</p><p className="mt-1 font-semibold text-neutral-900">{order.trackingDetails.courierName || "Courier"}</p></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Tracking ID / AWB</p><div className="mt-1 flex items-center gap-3"><span className="font-mono text-sm font-semibold text-neutral-900">{order.trackingDetails.trackingNumber}</span><CopyTrackingButton trackingNumber={order.trackingDetails.trackingNumber} /></div></div>{order.trackingDetails.trackingUrl && <a href={order.trackingDetails.trackingUrl} target="_blank" rel="noreferrer" className="rounded-lg bg-[#10264B] px-4 py-2 text-center text-xs font-semibold text-white">Track with Carrier ↗</a>}</div>}
          {!stage.terminal && <ol aria-label="Order progress" className="relative mt-8 grid grid-cols-1 gap-4 sm:grid-cols-5 sm:gap-2 before:absolute before:bottom-4 before:left-[11px] before:top-4 before:w-0.5 before:bg-neutral-200 sm:before:left-[10%] sm:before:right-[10%] sm:before:top-3 sm:before:h-0.5 sm:before:w-auto"><div className="absolute left-[11px] top-4 h-[var(--progress-height)] w-0.5 bg-[#10264B] sm:left-[10%] sm:top-3 sm:h-0.5 sm:w-[var(--progress-width)]" style={{ ["--progress-width" as string]: `${Math.max(0, Math.min(80, stepIndex / 4 * 80))}%`, ["--progress-height" as string]: `${Math.max(0, stepIndex * 40)}px` }} />{steps.map((label, index) => { const complete = index < stepIndex || order.status === "DELIVERED"; const active = index === stepIndex; return <li key={label} className="relative flex items-center gap-3 sm:flex-col sm:gap-2 sm:text-center"><span className={`z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold ${complete ? "border-[#10264B] bg-[#10264B] text-white" : active ? "border-[#F5B817] bg-[#FFF8DB] text-[#10264B] ring-4 ring-[#F5B817]/20 motion-safe:animate-pulse" : "border-neutral-300 bg-white text-neutral-400"}`}>{complete ? "✓" : index + 1}</span><span className={`text-xs ${active || complete ? "font-bold text-[#10264B]" : "text-neutral-400"}`}>{label}</span></li>; })}</ol>}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm lg:col-span-8"><div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 sm:px-6"><h2 className="text-sm font-bold text-[#10264B]">Garments Ordered ({order.items.reduce((sum, item) => sum + item.qty, 0)})</h2><span className="text-xs text-neutral-500">{order.items.length} {order.items.length === 1 ? "item" : "items"}</span></div><div className="divide-y divide-neutral-100">{order.items.map((item, index) => {
          const product = item.productId as unknown as { slug?: string; images?: string[] };
          const slug = product?.slug;
          const image = item.imageSnapshot || product?.images?.[0];
          const rawOptions = item.optionsSnapshot as unknown;
          const options: Record<string, string> = rawOptions instanceof Map ? Object.fromEntries(rawOptions) : rawOptions && typeof rawOptions === "object" ? rawOptions as Record<string, string> : {};
          const color = Object.entries(options).find(([key]) => /color/i.test(key))?.[1];
          const productHref = slug ? `/product/${slug}${color ? `?color=${encodeURIComponent(String(color))}` : ""}` : "/men";
          const finalPaise = item.finalPricePaise ?? item.priceSnapshotPaise;
          const originalPaise = item.compareAtPricePaise || item.basePricePaise || item.priceSnapshotPaise;
          return <article key={index} className="flex gap-4 p-5 sm:gap-5 sm:p-6"><Link href={productHref} className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">{image ? <Image src={image} alt={item.nameSnapshot} fill sizes="80px" className="object-cover" /> : <span className="flex h-full items-center justify-center text-[10px] text-neutral-400">Malli &amp; Co.</span>}</Link><div className="min-w-0 flex-1"><Link href={productHref} className="text-sm font-bold text-neutral-900 hover:text-[#10264B]">{item.nameSnapshot}</Link><p className="mt-1 font-mono text-[10px] text-neutral-500">SKU: {item.skuSnapshot} · Qty: {item.qty}</p><div className="mt-2 flex flex-wrap gap-1.5">{Object.entries(options).map(([key, value]) => <span key={key} className="rounded-md bg-neutral-100 px-2 py-1 text-[10px] text-neutral-600">{key}: {value}</span>)}</div>{item.campaignName && <span className="mt-2 inline-flex rounded-md border border-[#F5B817]/40 bg-[#FFF8DB] px-2 py-1 text-[10px] font-semibold text-[#7A5B00]">{item.campaignName}</span>}<div className="print-hidden mt-3 flex flex-wrap gap-2">{item.variantId && <BuyAgainButton variantId={item.variantId.toString()} />}<Link href={productHref} className="rounded-full border border-neutral-200 px-3 py-1.5 text-[11px] font-semibold text-neutral-600">View Item</Link></div></div><div className="shrink-0 text-right"><p className="text-sm font-bold text-neutral-900">{formatCurrency(finalPaise * item.qty)}</p>{(item.discountAmountPaise || 0) > 0 && <p className="mt-1 text-xs text-neutral-400 line-through">{formatCurrency(originalPaise * item.qty)}</p>}</div></article>;
        })}</div></section>
        <aside className="space-y-6 lg:col-span-4"><section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"><h2 className="text-sm font-bold text-[#10264B]">Shipment &amp; Order Updates</h2>{sortedTimeline.length ? <ol className="mt-5 space-y-5">{sortedTimeline.map((event, index) => <li key={index} className="flex gap-3"><span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${index === 0 ? "bg-[#F5B817] ring-4 ring-[#F5B817]/15" : "bg-neutral-300"}`} /><div><p className="text-xs font-semibold text-neutral-900">{event.note?.startsWith("Courier updated:") ? "Shipment tracking updated" : event.status.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase())}</p>{event.note && <p className="mt-1 text-xs leading-5 text-neutral-500">{event.note}</p>}<time className="mt-1 block text-[10px] text-neutral-400">{dateLabel(event.timestamp, { dateStyle: "medium", timeStyle: "short" })} IST</time></div></li>)}</ol> : <p className="mt-4 text-xs text-neutral-500">Order updates will appear here as your garments move through fulfillment.</p>}</section><section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"><h2 className="text-sm font-bold text-[#10264B]">Order Support &amp; Documents</h2><div className="mt-4 space-y-3"><PrintInvoiceButton /><p className="text-xs text-neutral-500">Need help with this order?</p><a href={`mailto:${COMPANY_GST_INFO.email}`} className="text-sm font-semibold text-[#10264B] underline underline-offset-4">{COMPANY_GST_INFO.email}</a></div></section></aside>
      </div>
    </main>
  );
}
