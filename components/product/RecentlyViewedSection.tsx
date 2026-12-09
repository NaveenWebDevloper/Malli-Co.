"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { WishlistButton } from "@/components/product/WishlistButton";
import type { CatalogProductItem } from "@/lib/catalog";

interface RecentlyViewedSectionProps {
  currentSlug: string;
}

export function RecentlyViewedSection({ currentSlug }: RecentlyViewedSectionProps) {
  const [products, setProducts] = useState<CatalogProductItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadRecentlyViewed = useCallback(async () => {
    if (typeof window === "undefined") return;

    try {
      const raw = localStorage.getItem("malli_recent_views");
      if (!raw) {
        setProducts([]);
        return;
      }

      let slugs: string[] = [];
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          slugs = parsed.filter(
            (s): s is string => typeof s === "string" && s.toLowerCase() !== currentSlug.toLowerCase(),
          );
        }
      } catch {
        slugs = [];
      }

      if (slugs.length === 0) {
        setProducts([]);
        return;
      }

      setIsLoading(true);
      const res = await fetch(
        `/api/products/recommendations?recentSlugs=${encodeURIComponent(
          slugs.slice(0, 10).join(","),
        )}&slug=${encodeURIComponent(currentSlug)}`,
      );

      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.recentlyViewed)) {
          setProducts(data.recentlyViewed);
        }
      }
    } catch (err) {
      console.warn("Failed to load recently viewed products:", err);
    } finally {
      setIsLoading(false);
    }
  }, [currentSlug]);

  useEffect(() => {
    void loadRecentlyViewed();

    const handleUpdate = () => {
      void loadRecentlyViewed();
    };

    window.addEventListener("malli_recent_views_updated", handleUpdate);
    return () => {
      window.removeEventListener("malli_recent_views_updated", handleUpdate);
    };
  }, [loadRecentlyViewed]);

  const clearHistory = (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem("malli_recent_views", JSON.stringify([currentSlug]));
      setProducts([]);
    } catch {
      // Ignore
    }
  };

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const cardWidth = scrollRef.current.clientWidth * 0.5;
    const offset = direction === "left" ? -cardWidth : cardWidth;
    scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  const formatRupees = (paise: number) => {
    const rupees = (paise / 100).toFixed(2);
    const parts = rupees.split(".");
    const integerPart = parts[0];
    const decimalPart = parts[1] === "00" ? "" : `.${parts[1]}`;
    const lastThree = integerPart.substring(integerPart.length - 3);
    const otherNumbers = integerPart.substring(0, integerPart.length - 3);
    const formattedInteger =
      otherNumbers !== ""
        ? otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + lastThree
        : lastThree;
    return `₹${formattedInteger}${decimalPart}`;
  };

  if (!isLoading && products.length === 0) {
    return null;
  }

  return (
    <section className="relative w-full border-t border-neutral-200/80 bg-white py-14 sm:py-20 px-4 sm:px-6 lg:px-12 font-sans">
      <div className="max-w-[1360px] mx-auto">
        {/* Header with Title and Scroll Controls */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <div className="flex items-center gap-2 text-[10px] sm:text-xs font-bold tracking-[0.22em] text-[#10264B] uppercase mb-1.5">
              <span className="w-5 h-[2px] bg-[#F5B817]" aria-hidden="true" />
              <span>Your Browsing History</span>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-sans font-extrabold text-[#10264B] tracking-tight">
              Recently Viewed Products
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 font-normal mt-1.5 max-w-xl">
              Quickly revisit styles and products you explored earlier in this session.
            </p>
          </div>

          {/* Right Controls: Clear History + Left / Right Arrows */}
          <div className="flex items-center gap-3 self-end sm:self-auto">
            {products.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="text-[11px] font-bold text-[#10264B]/70 hover:text-[#10264B] underline underline-offset-4 mr-2 transition-colors cursor-pointer"
              >
                Clear History
              </button>
            )}

            <button
              type="button"
              onClick={() => scroll("left")}
              aria-label="Scroll left"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-neutral-200 bg-white text-[#10264B] hover:bg-[#10264B] hover:text-white hover:border-[#10264B] flex items-center justify-center transition-all active:scale-95 shadow-xs cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current fill-none stroke-2">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => scroll("right")}
              aria-label="Scroll right"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-neutral-200 bg-white text-[#10264B] hover:bg-[#10264B] hover:text-white hover:border-[#10264B] flex items-center justify-center transition-all active:scale-95 shadow-xs cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current fill-none stroke-2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        {/* Horizontal Track */}
        <div
          ref={scrollRef}
          className="flex gap-4 sm:gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-4 pt-1 scrollbar-none select-none"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {products.map((item) => {
            const displayImage = item.firstImage || "/images/placeholder.jpg";
            const hoverImage = item.secondImage || displayImage;
            const hasHover = hoverImage !== displayImage;

            const finalPricePaise = item.pricing?.finalPrice || item.basePricePaise;
            const compareAtPaise =
              item.pricing?.compareAtPrice && item.pricing.compareAtPrice > finalPricePaise
                ? item.pricing.compareAtPrice
                : item.pricing?.basePrice && item.pricing.basePrice > finalPricePaise
                ? item.pricing.basePrice
                : item.compareAtPricePaise && item.compareAtPricePaise > finalPricePaise
                ? item.compareAtPricePaise
                : undefined;

            const discountPercent =
              item.pricing?.discountPercent ||
              (compareAtPaise
                ? Math.round(((compareAtPaise - finalPricePaise) / compareAtPaise) * 100)
                : 0);

            // Swatches
            const swatches =
              item.colorSwatches && item.colorSwatches.length > 0
                ? item.colorSwatches.slice(0, 3)
                : (item.availableColors || []).slice(0, 3).map((c) => ({
                    name: c,
                    hex: "#1A2B4C",
                  }));

            const moreColorsCount = Math.max(0, (item.availableColors?.length || 0) - 3);

            return (
              <div
                key={item._id}
                className="w-[calc(78vw-16px)] sm:w-[calc(46vw-16px)] md:w-[calc(31vw-16px)] lg:w-[calc(25%-18px)] flex-shrink-0 snap-start"
              >
                <div className="group relative flex flex-col rounded-2xl bg-white border border-neutral-200/80 overflow-hidden shadow-[0_2px_12px_rgba(16,38,75,0.03)] hover:shadow-[0_10px_28px_rgba(16,38,75,0.09)] hover:border-[#10264B]/20 transition-all duration-300 h-full">
                  {/* Photo Container */}
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-t-2xl bg-[#F4F5F7]">
                    <Link href={`/product/${item.slug}`} className="block w-full h-full">
                      <Image
                        src={displayImage}
                        alt={item.name}
                        fill
                        sizes="(max-width: 640px) 78vw, (max-width: 1024px) 33vw, 25vw"
                        className={`object-cover object-top transition-all duration-700 ease-out ${
                          hasHover ? "group-hover:opacity-0 group-hover:scale-105" : "group-hover:scale-105"
                        }`}
                      />
                      {hasHover && (
                        <Image
                          src={hoverImage}
                          alt={`${item.name} alternate view`}
                          fill
                          sizes="(max-width: 640px) 78vw, (max-width: 1024px) 33vw, 25vw"
                          className="object-cover object-top absolute inset-0 opacity-0 transition-all duration-700 ease-out group-hover:opacity-100 group-hover:scale-105"
                        />
                      )}
                    </Link>

                    {/* Top Left: Browsing Tag */}
                    <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-[#10264B]/90 backdrop-blur-md text-[9px] font-bold uppercase tracking-[0.16em] text-[#F5B817] pointer-events-none">
                      Viewed
                    </span>

                    {/* Top Right: Wishlist Heart Toggle */}
                    <WishlistButton
                      productId={item._id}
                      productName={item.name}
                      className="absolute top-3 right-3 z-20"
                    />

                    {/* Bottom Left: Brand / Category */}
                    {(item.category?.name || item.brand?.name) && (
                      <span className="absolute bottom-3 left-3 z-10 px-2.5 py-0.5 rounded-full bg-white/95 backdrop-blur-xs text-[#10264B] text-[9.5px] font-bold tracking-wider shadow-xs pointer-events-none border border-neutral-200/70">
                        {item.category?.name || item.brand?.name}
                      </span>
                    )}
                  </div>

                  {/* Card Body */}
                  <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between gap-3">
                    {/* Title */}
                    <Link href={`/product/${item.slug}`}>
                      <h3 className="text-xs sm:text-sm font-bold text-[#10264B] truncate group-hover:text-[#D39B0A] transition-colors">
                        {item.name}
                      </h3>
                    </Link>

                    {/* Swatches & Arrow Button Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {swatches.map((s, sIdx) => (
                          <span
                            key={sIdx}
                            title={s.name}
                            className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs inline-block"
                            style={{ backgroundColor: s.hex }}
                          />
                        ))}
                        {moreColorsCount > 0 && (
                          <span className="text-[10px] text-neutral-500 font-medium ml-0.5">
                            +{moreColorsCount} more
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/product/${item.slug}`}
                        aria-label={`View ${item.name}`}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-neutral-200 hover:border-[#F5B817] hover:bg-[#F5B817] flex items-center justify-center text-[#10264B] transition-all hover:scale-105 active:scale-95"
                      >
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 stroke-current fill-none stroke-2">
                          <path d="M5 12h14M12 5l7 7-7 7" />
                        </svg>
                      </Link>
                    </div>

                    {/* Price Row: Strict Integer Paise (Rule 2) */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-neutral-100">
                      <span className="text-sm sm:text-base font-extrabold text-[#10264B] tracking-tight">
                        {formatRupees(finalPricePaise)}
                      </span>

                      {(compareAtPaise || discountPercent > 0) && (
                        <div className="flex items-baseline gap-1.5 ml-auto">
                          {compareAtPaise && (
                            <span className="text-xs sm:text-[13px] text-neutral-400 line-through">
                              {formatRupees(compareAtPaise)}
                            </span>
                          )}
                          {discountPercent > 0 && (
                            <span className="text-[11px] sm:text-xs font-bold text-[#E11D48] bg-[#FFE4E6] px-2 py-0.5 rounded-full tracking-wide">
                              {discountPercent}% OFF
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

