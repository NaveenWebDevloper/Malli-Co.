import type { Metadata } from "next";
import { getCatalogProducts } from "@/lib/catalog";
import { getActiveHeroBanners, getActiveSeasonalBanner } from "@/lib/banners";
import { getFeaturedCollection } from "@/lib/collections";
import { getStoreShippingSettings } from "@/lib/settings";
import { HeroBannerCarousel } from "@/components/home/HeroBannerCarousel";
import { TrustBanner } from "@/components/home/TrustBanner";
import { CategoryShowcase } from "@/components/home/CategoryShowcase";
import { SeasonPicks } from "@/components/home/SeasonPicks";
import { TrendingCategories } from "@/components/home/TrendingCategories";
import { SaleBanner } from "@/components/home/SaleBanner";
import { SeasonalEssentials } from "@/components/home/SeasonalEssentials";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Malli & Co. | Premium Menswear & Kids' Clothing",
  description:
    "Discover ready-to-wear menswear and children's celebratory apparel crafted from 100% linen and pure cotton. Timeless styles delivered across India.",
  openGraph: {
    title: "Malli & Co. | Premium Menswear & Kids' Clothing",
    description:
      "Ready-to-wear menswear and children's celebratory apparel crafted from 100% linen and pure cotton.",
    url: "https://malliandco.com",
    siteName: "Malli & Co.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Malli & Co. | Premium Menswear & Kids' Clothing",
    description:
      "Ready-to-wear menswear and children's celebratory apparel crafted from 100% linen and pure cotton.",
  },
};

export default async function StoreHomePage() {
  const [banners, seasonalBanner, featuredCollection, { products }, shippingSettings] = await Promise.all([
    getActiveHeroBanners(),
    getActiveSeasonalBanner(),
    getFeaturedCollection(),
    getCatalogProducts({ limit: 10 }),
    getStoreShippingSettings(),
  ]);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: "Malli & Co.",
    description:
      "Premium menswear and kids' clothing crafted from pure linen and cotton.",
    url: "https://malliandco.com",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Near Vikas Pre School, Govt High School Road, Mallampet, Bachupally",
      addressLocality: "Hyderabad",
      addressRegion: "Telangana",
      postalCode: "500090",
      addressCountry: "IN",
    },
    currenciesAccepted: "INR",
    paymentAccepted: "Razorpay, Credit Card, UPI, Net Banking",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* 1. Premier Editorial Banner Carousel (Stage 3 & 4) */}
      <HeroBannerCarousel banners={banners} />

      {/* Trust & Guarantee Strip (Flush below hero banner with zero gaps) */}
      <TrustBanner shippingSettings={shippingSettings} />

      {/* 2. Shop by Category & Dual Feature Collection Banners */}
      <CategoryShowcase />

      {/* 3. Live Promotion Sale Banner (Top Priority Live Campaign) */}
      <div className="mb-16 sm:mb-24">
        <SaleBanner />
      </div>

      {/* 4. Season's Top Picks Curated Carousel */}
      <SeasonPicks initialCollection={featuredCollection} />

      {/* 5. Trending Categories Showcase (Flows seamlessly from Season's Top Picks and blends back into page background) */}
      <TrendingCategories />

      {/* 6. Autumn Winter Seasonal Essentials Campaign Showcase */}
      <div className="mt-14 sm:mt-24">
        <SeasonalEssentials products={products} bannerImage={seasonalBanner} />
      </div>
    </>
  );
}
