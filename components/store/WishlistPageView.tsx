"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useWishlist } from "@/components/store/WishlistContext";
import { useCart } from "@/components/store/CartContext";
import { WishlistButton } from "@/components/product/WishlistButton";
import { PriceTag } from "@/components/product/PriceTag";
import { getColorHex } from "@/lib/collections";
import { parseColorComponents } from "@/lib/colors";
import type { WishlistPopulatedItem } from "@/lib/wishlist";

function WishlistGridCard({ item }: { item: WishlistPopulatedItem }) {
  const { addToCart } = useCart();
  const { removeFromWishlist } = useWishlist();

  const [selectedColor, setSelectedColor] = useState<string | null>(
    item.preferredColor || item.availableColors[0] || null,
  );
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [isPickingSize, setIsPickingSize] = useState(false);
  const [isMoving, setIsMoving] = useState(false);

  const matchedSwatch = selectedColor
    ? item.colorSwatches.find(
        (s) => s.name.toLowerCase() === selectedColor.toLowerCase(),
      )
    : undefined;

  const displayImage =
    matchedSwatch?.image || item.firstImage || "/images/placeholder.jpg";
  const productHref = selectedColor
    ? `/product/${item.slug}?color=${encodeURIComponent(selectedColor)}`
    : `/product/${item.slug}`;

  const handleMoveToBag = async (size?: string) => {
    if (!item.hasStock || isMoving) return;

    // If product has multiple sizes and user hasn't picked one yet, open size selector
    if (!size && item.availableSizes.length > 0 && !selectedSize) {
      setIsPickingSize(true);
      return;
    }

    const chosenSize = size || selectedSize;
    const targetVariant =
      item.variants?.find((v) => {
        const vSize = v.options?.Size || v.options?.size;
        const vColor = v.options?.Color || v.options?.color;
        const sizeOk = !chosenSize || vSize === chosenSize;
        const colorOk =
          !selectedColor ||
          (vColor && vColor.toLowerCase() === selectedColor.toLowerCase());
        return sizeOk && colorOk && v.stock > 0;
      }) ||
      item.variants?.find((v) => {
        const vSize = v.options?.Size || v.options?.size;
        return (!chosenSize || vSize === chosenSize) && v.stock > 0;
      }) ||
      item.variants?.find((v) => v.stock > 0);

    if (!targetVariant) return;

    setIsMoving(true);
    try {
      await addToCart(targetVariant._id, 1);
      await removeFromWishlist(item._id);
    } catch {
      // Handled by CartContext
    } finally {
      setIsMoving(false);
      setIsPickingSize(false);
    }
  };

  return (
    <div className="group relative flex flex-col rounded-2xl bg-white border border-neutral-200/80 shadow-[0_2px_10px_rgba(16,38,75,0.03)] hover:shadow-[0_10px_24px_rgba(16,38,75,0.08)] hover:border-[#10264B]/20 transition-all duration-300 overflow-hidden font-sans min-w-0">
      {/* Thumbnail */}
      <div className="relative aspect-[4/5] m-2 mb-0 overflow-hidden rounded-xl bg-[#F4F5F7]">
        <Link href={productHref} className="block w-full h-full">
          <Image
            src={displayImage}
            alt={item.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </Link>

        {/* Top-Left Status Badge */}
        {!item.hasStock && (
          <span className="absolute top-2.5 left-2.5 z-10 bg-neutral-900/90 text-white text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-md pointer-events-none">
            Sold Out
          </span>
        )}

        {/* Top-Right Heart Toggle (Remove / Toggle) */}
        <WishlistButton
          productId={item._id}
          productName={item.name}
          preferredColor={selectedColor ?? undefined}
          className="absolute top-2.5 right-2.5 z-20"
        />

        {/* Inline Size Selection Overlay for Move to Bag */}
        {isPickingSize && item.availableSizes.length > 0 && (
          <div className="absolute inset-x-2.5 bottom-2.5 z-30 bg-white rounded-xl p-2.5 border border-neutral-200 shadow-xl">
            <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-neutral-100">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#10264B]">
                Select Size
              </span>
              <button
                type="button"
                onClick={() => setIsPickingSize(false)}
                className="text-neutral-400 hover:text-[#10264B] text-xs font-bold px-1 cursor-pointer"
                aria-label="Close size selection"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {item.availableSizes.map((sz) => {
                const variantForSize = item.variants?.find((v) => {
                  const s = v.options?.Size || v.options?.size;
                  const c = v.options?.Color || v.options?.color;
                  return (
                    s === sz &&
                    (!selectedColor ||
                      !c ||
                      c.toLowerCase() === selectedColor.toLowerCase()) &&
                    v.stock > 0
                  );
                }) || item.variants?.find((v) => (v.options?.Size || v.options?.size) === sz && v.stock > 0);

                const available = Boolean(variantForSize);
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={!available || isMoving}
                    onClick={() => {
                      setSelectedSize(sz);
                      void handleMoveToBag(sz);
                    }}
                    className={`py-1.5 text-center text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                      !available
                        ? "bg-neutral-100 text-neutral-300 line-through cursor-not-allowed"
                        : "bg-neutral-50 text-[#10264B] border border-neutral-200 hover:bg-[#F5B817] hover:border-[#F5B817]"
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Details & Move to Bag CTA */}
      <div className="px-3.5 pt-3 pb-3.5 flex flex-col flex-1 justify-between gap-2.5 min-w-0">
        <div>
          <Link
            href={productHref}
            title={item.name}
            className="block text-[13px] sm:text-sm font-bold text-[#10264B] hover:text-[#1C3E6D] truncate transition-colors"
          >
            {item.name}
          </Link>

          {/* Interactive Color Swatches */}
          {item.colorSwatches.length > 1 && (
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              {item.colorSwatches.slice(0, 4).map((swatch) => {
                const comps = parseColorComponents(swatch.name);
                const swatchBg =
                  comps.length > 1
                    ? `linear-gradient(135deg, ${comps[0]} 50%, ${comps[1]} 50%)`
                    : comps[0] || getColorHex(swatch.name);
                const isSelected =
                  selectedColor?.toLowerCase() === swatch.name.toLowerCase();

                return (
                  <button
                    key={swatch.name}
                    type="button"
                    onClick={() => setSelectedColor(swatch.name)}
                    title={swatch.name}
                    aria-label={`Select color ${swatch.name}`}
                    className={`w-4 h-4 rounded-full transition-all cursor-pointer ${
                      isSelected
                        ? "ring-2 ring-[#10264B] ring-offset-1 scale-110"
                        : "border border-neutral-300 hover:scale-110"
                    }`}
                    style={
                      swatch.image
                        ? {
                            backgroundImage: `url(${swatch.image})`,
                            backgroundSize: "cover",
                            backgroundPosition: "top center",
                          }
                        : { background: swatchBg }
                    }
                  />
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-2.5 pt-1">
          <PriceTag
            finalPricePaise={item.pricing?.finalPrice ?? item.basePricePaise}
            compareAtPricePaise={
              item.pricing?.compareAtPrice || item.compareAtPricePaise
            }
            discountPercent={item.pricing?.discountPercent || 0}
            size="md"
          />

          <button
            type="button"
            disabled={!item.hasStock || isMoving}
            onClick={() => void handleMoveToBag()}
            className="w-full h-9.5 rounded-xl bg-[#F5B817] hover:bg-[#E5A707] disabled:bg-neutral-100 disabled:text-neutral-400 text-[#10264B] text-xs font-extrabold tracking-wide transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            {!item.hasStock
              ? "Currently Sold Out"
              : isMoving
              ? "Moving to Cart..."
              : isPickingSize
              ? "Choose Size Above"
              : "Move to Cart"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function WishlistPageView() {
  const { items, itemCount, isLoading, clearWishlist } = useWishlist();
  const [isClearing, setIsClearing] = useState(false);

  const handleClear = async () => {
    setIsClearing(true);
    try {
      await clearWishlist();
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 font-sans text-[#10264B]">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex items-center gap-2 text-xs text-neutral-500 font-medium"
      >
        <Link href="/" className="hover:text-[#10264B] transition-colors">
          Home
        </Link>
        <span className="text-neutral-300">/</span>
        <span className="text-[#10264B] font-semibold">Wishlist</span>
      </nav>

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200/80 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#10264B] flex items-baseline gap-2.5">
            <span>My Wishlist</span>
            <span className="text-base sm:text-lg font-medium text-neutral-500">
              ({itemCount} {itemCount === 1 ? "Item" : "Items"})
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Save your favorite menswear and kids&apos; styles for quick access anytime.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            disabled={isClearing}
            onClick={() => void handleClear()}
            className="self-start sm:self-auto px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-600 hover:text-[#E11D48] transition-colors cursor-pointer disabled:opacity-50"
          >
            {isClearing ? "Clearing..." : "Clear Wishlist"}
          </button>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white border border-neutral-200/80 p-2.5 space-y-3 animate-pulse"
            >
              <div className="aspect-[4/5] rounded-xl bg-neutral-100" />
              <div className="h-4 bg-neutral-100 rounded w-3/4 mx-1" />
              <div className="h-4 bg-neutral-100 rounded w-1/2 mx-1" />
              <div className="h-9 bg-neutral-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        /* Empty State */
        <div className="rounded-2xl bg-white border border-neutral-200/80 shadow-[0_2px_12px_rgba(16,38,75,0.03)] px-6 py-16 sm:py-20 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#F8FAFC] border border-neutral-200 flex items-center justify-center text-[#10264B]">
            <svg
              className="w-7 h-7"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.75}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
              />
            </svg>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#10264B]">
            Your wishlist is empty
          </h2>
          <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto leading-relaxed">
            Tap the heart icon on any item across Malli &amp; Co. to save styles you love and move them to your cart whenever you&apos;re ready.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/men"
              className="px-6 py-3 rounded-full bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-xs font-extrabold uppercase tracking-wider shadow-sm transition-colors"
            >
              Shop Men&apos;s Wear →
            </Link>
            <Link
              href="/kids"
              className="px-6 py-3 rounded-full border border-[#10264B] text-[#10264B] hover:bg-[#10264B] hover:text-white text-xs font-extrabold uppercase tracking-wider transition-colors"
            >
              Shop Kids&apos; Wear
            </Link>
          </div>
        </div>
      ) : (
        /* Saved Items Grid */
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {items.map((item) => (
            <WishlistGridCard key={item._id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

export default WishlistPageView;

