"use client";

import React, { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { WishlistButton } from "@/components/product/WishlistButton";
import type { CatalogProductItem } from "@/lib/catalog";

export const FALLBACK_SEASONAL_BANNER = "/uploads/banners/banner-1794072819742-31a3ae6d.png";

export interface SeasonalEssentialsProps {
  products: CatalogProductItem[];
  bannerImage?: string;
}

export function SeasonalEssentials({
  products,
  bannerImage = FALLBACK_SEASONAL_BANNER,
}: SeasonalEssentialsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleScroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const cardWidth = scrollRef.current.clientWidth * 0.45;
    const offset = direction === "left" ? -cardWidth : cardWidth;
    scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  const formatRupees = (paise: number) => {
    const rupees = Math.round(paise / 100);
    return `₹${rupees.toLocaleString("en-IN")}`;
  };

  if (!products || products.length === 0) return null;

  return (
    <section className="relative w-full overflow-hidden bg-[#071122] border-b border-[#10264B]">
      {/* =========================================================================
          BACKGROUND CAMPAIGN BANNER (Configured strictly by Admin in Admin Console)
      ========================================================================= */}
      <div className="relative w-full min-h-[640px] sm:min-h-[700px] lg:min-h-[780px] xl:min-h-[840px] flex flex-col justify-between">
        {/* Banner Image */}
        <div className="absolute inset-0 z-0">
          <Image
            src={bannerImage || FALLBACK_SEASONAL_BANNER}
            alt="Malli & Co. Autumn Winter Campaign Editorial"
            fill
            priority={false}
            sizes="100vw"
            className="object-cover object-center"
          />
          {/* Subtle gradient overlays to ensure text & cards readability while preserving model clarity */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-black/75 pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent pointer-events-none" />
        </div>

        {/* =======================================================================
            TOP BAR: ATELIER WATERMARK ONLY (No public changing controls)
        ======================================================================= */}
        <div className="relative z-20 w-full px-4 sm:px-8 lg:px-12 pt-6 sm:pt-8 flex items-center justify-end">
          <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.28em] text-white/60 drop-shadow-sm pointer-events-none">
            Malli &amp; Co.
          </span>
        </div>

        {/* =======================================================================
            CONTENT STAGE: EDITORIAL TYPOGRAPHY & OVERLAPPING CARDS CAROUSEL
        ======================================================================= */}
        <div className="relative z-10 w-full px-4 sm:px-8 lg:px-12 pb-8 sm:pb-12 mt-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            {/* Left Column: Spacer / Atmospheric Focus on Ambassador Image on Desktop */}
            <div className="hidden lg:block lg:col-span-4 xl:col-span-4" />

            {/* Right Column: Campaign Typography Header + Overlapping Cards Carousel */}
            <div className="lg:col-span-8 xl:col-span-8 flex flex-col space-y-6">
              {/* Campaign Typography Header (Customized for Malli & Co.) */}
              <div className="flex flex-col items-start lg:items-end w-full">
                {/* Title Line 1: AUTUMN + Outlined 26 */}
                <div className="flex items-baseline gap-3 sm:gap-4">
                  <h2 className="font-sans font-black tracking-tight text-3xl sm:text-5xl lg:text-6xl xl:text-7xl text-white uppercase drop-shadow-lg leading-none">
                    AUTUMN
                  </h2>
                  <span
                    className="font-sans font-black tracking-tighter text-4xl sm:text-6xl lg:text-7xl xl:text-8xl text-transparent uppercase select-none drop-shadow-md leading-none"
                    style={{
                      WebkitTextStroke: "2px rgba(255, 255, 255, 0.95)",
                    }}
                  >
                    26
                  </span>
                </div>

                {/* Title Line 2: WINTER with Underline Rule */}
                <div className="w-full flex items-center justify-start lg:justify-end border-b-2 border-white/80 pb-2 mt-1 sm:mt-1.5">
                  <h3 className="font-sans font-black tracking-tight text-3xl sm:text-5xl lg:text-6xl xl:text-7xl text-white uppercase drop-shadow-lg leading-none">
                    WINTER
                  </h3>
                </div>

                {/* Sub-bar: Collection Label & SHOP ALL Link */}
                <div className="w-full flex items-center justify-between pt-2">
                  <span className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.24em] text-white/90 drop-shadow-xs">
                    Malli &amp; Co. Collection
                  </span>
                  <Link
                    href="/men"
                    className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white hover:text-[#F5B817] transition-colors flex items-center gap-1.5 group cursor-pointer"
                  >
                    <span>Shop All</span>
                    <span className="group-hover:translate-x-1 transition-transform">→</span>
                  </Link>
                </div>
              </div>

              {/* ===================================================================
                  OVERLAPPING CARDS CAROUSEL (3 visible cards on desktop)
              =================================================================== */}
              <div className="relative w-full pt-2">
                {/* Carousel Navigation Buttons (< and >) */}
                <button
                  type="button"
                  onClick={() => handleScroll("left")}
                  aria-label="Previous products"
                  className="absolute -left-3 sm:-left-5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 hover:bg-[#F5B817] text-[#10264B] flex items-center justify-center font-bold text-base shadow-xl transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer backdrop-blur-xs"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current fill-none stroke-2">
                    <path d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => handleScroll("right")}
                  aria-label="Next products"
                  className="absolute -right-3 sm:-right-5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 hover:bg-[#F5B817] text-[#10264B] flex items-center justify-center font-bold text-base shadow-xl transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer backdrop-blur-xs"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current fill-none stroke-2">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </button>

                {/* Horizontal Scroll Track */}
                <div
                  ref={scrollRef}
                  className="flex gap-3 sm:gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 scrollbar-none select-none"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {products.map((item) => {
                    const displayImage =
                      item.firstImage || item.images?.[0] || "/images/placeholder.jpg";
                    const hoverImage =
                      item.secondImage ||
                      (item.images && item.images.length > 1 ? item.images[1] : displayImage);
                    const hasHover = hoverImage !== displayImage;

                    const finalPricePaise = item.pricing?.finalPrice || item.basePricePaise;
                    const compareAtPricePaise =
                      item.pricing?.compareAtPrice &&
                      item.pricing.compareAtPrice > finalPricePaise
                        ? item.pricing.compareAtPrice
                        : item.pricing?.basePrice &&
                          item.pricing.basePrice > finalPricePaise
                        ? item.pricing.basePrice
                        : item.compareAtPricePaise &&
                          item.compareAtPricePaise > finalPricePaise
                        ? item.compareAtPricePaise
                        : undefined;

                    return (
                      <div
                        key={item._id}
                        className="w-[calc(76vw-16px)] sm:w-[calc(44vw-16px)] md:w-[calc(32vw-16px)] lg:w-[calc(33.333%-11px)] flex-shrink-0 snap-start"
                      >
                        <div className="group relative flex flex-col aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#F4F5F7] border border-white/20 shadow-xl hover:shadow-2xl transition-all duration-300">
                          <Link
                            href={`/product/${item.slug}`}
                            className="block w-full h-full relative"
                          >
                            {/* Primary Image */}
                            <Image
                              src={displayImage}
                              alt={item.name}
                              fill
                              sizes="(max-width: 640px) 76vw, (max-width: 1024px) 33vw, 25vw"
                              className={`object-cover object-top transition-all duration-700 ease-out ${
                                hasHover
                                  ? "group-hover:opacity-0 group-hover:scale-105"
                                  : "group-hover:scale-105"
                              }`}
                            />

                            {/* Secondary Image Crossfade on Hover */}
                            {hasHover && (
                              <Image
                                src={hoverImage}
                                alt={`${item.name} alternate view`}
                                fill
                                sizes="(max-width: 640px) 76vw, (max-width: 1024px) 33vw, 25vw"
                                className="object-cover object-top absolute inset-0 opacity-0 transition-all duration-700 ease-out group-hover:opacity-100 group-hover:scale-105"
                              />
                            )}
                          </Link>

                          {/* Top-Left Tag: Gold "NEW DROP" */}
                          <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none">
                            <span className="rounded-full bg-[#F5B817] text-[#10264B] text-[9px] sm:text-[9.5px] uppercase font-extrabold tracking-widest px-2.5 py-1 shadow-sm">
                              NEW DROP
                            </span>
                          </div>

                          {/* Top-Right Wishlist Heart Toggle */}
                          <WishlistButton
                            productId={item._id}
                            productName={item.name}
                            size="sm"
                            className="absolute top-2.5 right-2.5 z-20"
                          />

                          {/* =======================================================
                              BOTTOM INFO BAR (Navy + Gold)
                          ======================================================= */}
                          <Link
                            href={`/product/${item.slug}`}
                            className="absolute inset-x-0 bottom-0 z-10 bg-[#10264B]/95 text-white flex items-center justify-between py-2.5 px-3 border-t border-white/15 backdrop-blur-xs transition-colors hover:bg-[#10264B]"
                          >
                            {/* Left: Price in Rupees */}
                            <div className="flex items-baseline gap-1.5 flex-shrink-0">
                              <span className="text-xs sm:text-sm font-extrabold tracking-tight text-[#F5B817]">
                                {formatRupees(finalPricePaise)}
                              </span>
                              {compareAtPricePaise && (
                                <span className="text-[10px] text-neutral-300 line-through">
                                  {formatRupees(compareAtPricePaise)}
                                </span>
                              )}
                            </div>

                            {/* Right: Uppercase Truncated Product Name */}
                            <span
                              title={item.name}
                              className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-neutral-200 truncate ml-2 text-right group-hover:text-white"
                            >
                              {item.name}
                            </span>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default SeasonalEssentials;
