import { Suspense } from "react";
import { StoreHeader, type HeaderNavData } from "@/components/store/StoreHeader";
import { AnnouncementBar } from "@/components/store/AnnouncementBar";
import { StoreFooter } from "@/components/store/StoreFooter";
import { CartProvider } from "@/components/store/CartContext";
import { WishlistProvider } from "@/components/store/WishlistContext";
import { SmoothScrollProvider } from "@/components/providers/SmoothScrollProvider";
import { PageTransitionProvider } from "@/components/providers/PageTransitionProvider";
import { StorePreloader } from "@/components/store/StorePreloader";
import { NavigationProgressBar } from "@/components/store/NavigationProgressBar";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import { Category } from "@/models/Category";
import { Collection } from "@/models/Collection";
import { Campaign } from "@/models/Campaign";
import { getStoreShippingSettings } from "@/lib/settings";

async function getHeaderNavData(): Promise<HeaderNavData> {
  try {
    await connectDB();
    const now = new Date();

    const [categories, collections, activeCampaign] = await Promise.all([
      Category.find({ isActive: true })
        .select("name slug gender")
        .sort({ createdAt: 1 })
        .limit(24)
        .lean(),
      Collection.find({ active: true })
        .select("name title slug")
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean(),
      Campaign.findOne({
        active: true,
        startsAt: { $lte: now },
        endsAt: { $gte: now },
      })
        .select("name slug")
        .sort({ priority: -1, startsAt: 1 })
        .lean(),
    ]);

    const kidsCategories = categories
      .filter((c) => c.gender === "KIDS" || c.gender === "UNISEX")
      .map((c) => ({ name: c.name, slug: c.slug }));

    const menCategories = categories
      .filter((c) => c.gender === "MEN" || c.gender === "UNISEX")
      .map((c) => ({ name: c.name, slug: c.slug }));

    const bestSellerCollection =
      collections.find((col) => /best|featured|popular|top/i.test(`${col.name} ${col.slug}`)) ||
      collections[0] ||
      null;

    return {
      kidsCategories: kidsCategories.slice(0, 8),
      menCategories: menCategories.slice(0, 8),
      bestSellersHref: bestSellerCollection
        ? `/collections/${bestSellerCollection.slug}`
        : "/collections",
      offersHref: activeCampaign ? `/sale/${activeCampaign.slug}` : "/collections",
      offersLabel: activeCampaign ? "Offers" : "Offers",
      hasLiveOffer: Boolean(activeCampaign),
    };
  } catch {
    return {
      kidsCategories: [],
      menCategories: [],
      bestSellersHref: "/collections",
      offersHref: "/collections",
      offersLabel: "Offers",
      hasLiveOffer: false,
    };
  }
}

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, navData, shippingSettings] = await Promise.all([
    auth(),
    getHeaderNavData(),
    getStoreShippingSettings(),
  ]);
  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <WishlistProvider>
      <CartProvider>
        <SmoothScrollProvider>
          <Suspense fallback={null}>
            <NavigationProgressBar />
          </Suspense>
          <StorePreloader />
          <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#10264B] selection:bg-[#10264B] selection:text-white overflow-x-clip font-sans">
            <AnnouncementBar />
            <Suspense fallback={<div className="h-[110px] sm:h-[112px] lg:h-[114px] xl:h-[118px] bg-white border-b border-neutral-200/80" />}>
              <StoreHeader isAdmin={isAdmin} navData={navData} />
            </Suspense>
            <main
              className="flex-1 pt-[110px] sm:pt-[112px] lg:pt-[114px] xl:pt-[118px]"
              style={{ paddingTop: "var(--header-offset)" }}
            >
              <PageTransitionProvider>{children}</PageTransitionProvider>
            </main>
            <StoreFooter shippingSettings={shippingSettings} />
          </div>
        </SmoothScrollProvider>
      </CartProvider>
    </WishlistProvider>
  );
}
