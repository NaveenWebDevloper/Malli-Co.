import type { Metadata } from "next";
import { CartPageView } from "@/components/store/CartPageView";

export const metadata: Metadata = {
  title: "Your Cart | Malli & Co.",
  description: "Review items in your shopping cart before proceeding to checkout.",
};

export default function CartPage() {
  return (
    <div className="min-h-[calc(100vh-var(--header-offset))] bg-[#F8FAFC] font-sans text-[#10264B]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <CartPageView />
      </div>
    </div>
  );
}
