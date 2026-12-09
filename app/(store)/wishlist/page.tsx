import type { Metadata } from "next";
import { WishlistPageView } from "@/components/store/WishlistPageView";

export const metadata: Metadata = {
  title: "My Wishlist | Malli & Co.",
  description:
    "View and manage your saved Malli & Co. menswear and kids' apparel favorites.",
  robots: { index: false, follow: false },
};

export default function WishlistPage() {
  return (
    <div className="min-h-[calc(100vh-var(--header-offset))] bg-[#F8FAFC] font-sans text-[#10264B]">
      <WishlistPageView />
    </div>
  );
}

