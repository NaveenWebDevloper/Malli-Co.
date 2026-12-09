export const dynamic = "force-dynamic";
import Link from "next/link";
import { ShippingSettingsForm } from "@/components/admin/ShippingSettingsForm";

export default function AdminShippingPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Shipping &amp; Delivery Charges
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Manage standard shipping fees, free-shipping thresholds, express delivery options, and storefront shipping notices.
          </p>
        </div>

        <Link
          href="/admin/settings"
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          <span>← Store Settings</span>
        </Link>
      </div>

      <ShippingSettingsForm />
    </div>
  );
}

