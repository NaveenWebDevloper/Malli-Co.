export const dynamic = "force-dynamic";
import Link from "next/link";
import { PaymentSettingsForm } from "@/components/admin/PaymentSettingsForm";
import { ShippingSettingsForm } from "@/components/admin/ShippingSettingsForm";
import {
  getStorePaymentSettings,
  getStoreShippingSettings,
} from "@/lib/settings";
import { formatCurrency } from "@/lib/currency";
import { getAdminEmailRecipients } from "@/lib/settings";
import { AdminEmailSettingsForm } from "@/components/admin/AdminEmailSettingsForm";

export default async function AdminSettingsPage() {
  const [paymentSettings, shippingSettings, adminEmailRecipients] = await Promise.all([
    getStorePaymentSettings(),
    getStoreShippingSettings(),
    getAdminEmailRecipients(),
  ]);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
          Store & System Settings
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Visual storefront lookbook configurations, manual UPI payment gateway, and shipping parameters.
        </p>
      </div>

      {/* Payment Gateways (Razorpay & Manual UPI) */}
      <PaymentSettingsForm />

      {/* Shipping Charges & Express Delivery */}
      <ShippingSettingsForm />

      <AdminEmailSettingsForm initialRecipients={adminEmailRecipients} />

      <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Transactional email delivery</h2>
        <p className="mt-2 max-w-3xl text-xs leading-5 text-neutral-500">SMTP credentials are configured as server environment variables. Review queued, delivered, and failed messages in the email delivery log.</p>
        <Link href="/admin/emails" className="mt-4 inline-flex rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-neutral-900">Open Email Delivery →</Link>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Hero Carousel Settings Card */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-xl text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
              🎠
            </div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
              Storefront 3D Hero Lookbook
            </h2>
            <p className="text-xs text-neutral-500 leading-relaxed dark:text-neutral-400">
              Customize the images, titles, fabrics, and arrangement of garments rendered in the high-performance WebGL 3D FlexCarousel on the storefront homepage.
            </p>
          </div>

          <div className="pt-6">
            <Link
              href="/admin/hero"
              className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-black transition dark:bg-white dark:text-black dark:hover:bg-neutral-200"
            >
              <span>Manage Carousel Slides</span>
              <span>→</span>
            </Link>
          </div>
        </div>

        {/* Payment & Shipping Card */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-xl text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
              💳
            </div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
              Payments & Logistics
            </h2>
            <p className="text-xs text-neutral-500 leading-relaxed dark:text-neutral-400">
              Razorpay API keys, INR integer paise processing rules, and live shipping charges (
              {shippingSettings.shippingEnabled && shippingSettings.standardShippingPaise > 0
                ? `${formatCurrency(shippingSettings.standardShippingPaise)} standard${
                    shippingSettings.freeShippingThresholdPaise > 0
                      ? ` / Free ≥ ${formatCurrency(shippingSettings.freeShippingThresholdPaise)}`
                      : ""
                  }`
                : "Complimentary Storewide"}
              {shippingSettings.expressShippingEnabled
                ? ` • Express ${formatCurrency(shippingSettings.expressShippingPaise)}`
                : ""}
              ).
            </p>
          </div>

          <div className="pt-6 flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                paymentSettings.razorpayActive
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
              }`}
            >
              {paymentSettings.razorpayActive
                ? `Razorpay Active (${paymentSettings.razorpayMode === "LIVE" ? "Live Mode" : "Test Mode"})`
                : paymentSettings.razorpayAvailable
                ? "Razorpay Disabled in Settings"
                : "Razorpay Keys Not Configured"}
            </span>
            <Link
              href="/admin/shipping"
              className="text-xs font-semibold text-neutral-900 underline underline-offset-4 hover:text-neutral-600 dark:text-neutral-100"
            >
              Open Shipping Manager →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
