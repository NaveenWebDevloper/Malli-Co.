import type { Metadata } from "next";
import { DiscountsManager } from "@/components/admin/DiscountsManager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Discounts & Coupons | Admin Console | Malli & Co.",
  description:
    "Manage automatic storefront discounts, product MRP pricing, and checkout promo codes.",
};

export default function AdminDiscountsPage() {
  return (
    <div className="space-y-6">
      <DiscountsManager />
    </div>
  );
}

