"use client";

import { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "./CartContext";
import type { DetailedProduct } from "@/lib/catalog";
import { getColorHex, isLightColor, parseColorComponents } from "@/lib/colors";
import { formatCurrency } from "@/lib/currency";
import {
  DEFAULT_SHIPPING_SETTINGS,
  type StoreShippingSettings,
} from "@/lib/shipping";
import { SizeGuideModal } from "./SizeGuideModal";
import { WishlistButton } from "@/components/product/WishlistButton";

export function ProductDetailView({
  product,
  initialColor,
  shippingSettings = DEFAULT_SHIPPING_SETTINGS,
}: {
  product: DetailedProduct;
  initialColor?: string;
  shippingSettings?: StoreShippingSettings;
}) {
  const router = useRouter();
  const { addToCart } = useCart();

  // Extract all distinct options from variants
  const { allSizes, allColors, isVariable } = useMemo(() => {
    const sizeSet = new Set<string>();
    const colorSet = new Set<string>();

    for (const v of product.variants) {
      if (v.options?.Size) sizeSet.add(v.options.Size);
      if (v.options?.Color) colorSet.add(v.options.Color);
    }

    return {
      allSizes: Array.from(sizeSet),
      allColors: Array.from(colorSet),
      isVariable: product.type === "VARIABLE" && (sizeSet.size > 0 || colorSet.size > 0),
    };
  }, [product]);

  // Initial color & size selection (respects ?color= param from listing cards)
  const resolvedInitialColor = useMemo(() => {
    if (initialColor) {
      const matched = allColors.find(
        (c) => c.toLowerCase() === initialColor.trim().toLowerCase(),
      );
      if (matched) return matched;
    }
    return allColors[0] || "";
  }, [allColors, initialColor]);

  const [selectedColor, setSelectedColor] = useState<string>(
    () => resolvedInitialColor,
  );

  const [selectedSize, setSelectedSize] = useState<string>(() => {
    if (!resolvedInitialColor) return allSizes[0] || "";
    const inStockSize = allSizes.find((sz) => {
      const v = product.variants.find(
        (variant) =>
          variant.options?.Color === resolvedInitialColor &&
          variant.options?.Size === sz,
      );
      return v && v.stock > 0;
    });
    return inStockSize || allSizes[0] || "";
  });

  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [addedToast, setAddedToast] = useState(false);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const [saleTimeText, setSaleTimeText] = useState<string>("");

  // Active Variant based on selection
  const activeVariant = useMemo(() => {
    if (!isVariable) {
      return product.variants[0] || null;
    }
    return (
      product.variants.find((v) => {
        const matchesColor = !selectedColor || v.options?.Color === selectedColor;
        const matchesSize = !selectedSize || v.options?.Size === selectedSize;
        return matchesColor && matchesSize;
      }) || null
    );
  }, [product.variants, isVariable, selectedColor, selectedSize]);

  // Map each Color option to its assigned garment photography (across any size in that color)
  const { colorImageMap, hasDistinctColorImages } = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const colorName of allColors) {
      const matching = product.variants.filter(
        (v) => (v.options?.Color || "").toLowerCase() === colorName.toLowerCase(),
      );
      const urlSet = new Set<string>();
      for (const mv of matching) {
        for (const img of mv.images || []) {
          if (img && !img.includes("simulated_")) {
            urlSet.add(img);
          }
        }
      }
      map[colorName] = Array.from(urlSet);
    }

    const firstImagesPerColor = new Set(
      allColors.map((c) => map[c]?.[0]).filter(Boolean),
    );

    return {
      colorImageMap: map,
      hasDistinctColorImages: firstImagesPerColor.size > 1,
    };
  }, [allColors, product.variants]);

  // Active Image Gallery: prefer active variant images, then any image mapped to selectedColor, else product gallery
  const galleryImages = useMemo(() => {
    const validVariantImages = (activeVariant?.images || []).filter(
      (img) => Boolean(img) && !img.includes("simulated_"),
    );
    if (validVariantImages.length > 0) {
      return validVariantImages;
    }
    if (selectedColor && colorImageMap[selectedColor]?.length > 0) {
      return colorImageMap[selectedColor];
    }
    const validProductImages = (product.images || []).filter(
      (img) => Boolean(img) && !img.includes("simulated_"),
    );
    return validProductImages.length > 0
      ? validProductImages
      : ["/images/products/linen-oxford-front.jpg"];
  }, [activeVariant, selectedColor, colorImageMap, product.images]);

  // Keep quantity clamped within available stock on variant change
  const currentStock = activeVariant ? activeVariant.stock : 0;
  const isOutOfStock = currentStock <= 0;

  useEffect(() => {
    if (currentStock > 0 && quantity > currentStock) {
      setQuantity(currentStock);
    } else if (quantity < 1) {
      setQuantity(1);
    }
  }, [currentStock, quantity]);

  // Close lightbox on Escape & navigate with arrow keys
  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsLightboxOpen(false);
      if (e.key === "ArrowRight" && galleryImages.length > 1) {
        setActiveImageIndex((i) => (i + 1) % galleryImages.length);
      }
      if (e.key === "ArrowLeft" && galleryImages.length > 1) {
        setActiveImageIndex((i) => (i - 1 + galleryImages.length) % galleryImages.length);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isLightboxOpen, galleryImages.length]);

  // Sale countdown timer
  useEffect(() => {
    if (!product.activeCampaign?.endsAt) return;
    const endsAtMs = new Date(product.activeCampaign.endsAt).getTime();

    const updateTimer = () => {
      const diff = endsAtMs - Date.now();
      if (diff <= 0) {
        setSaleTimeText("Ended");
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      if (days > 0) {
        setSaleTimeText(`${days}d ${hours}h left`);
      } else {
        setSaleTimeText(`${hours}h ${mins}m ${secs}s left`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [product.activeCampaign?.endsAt]);

  // Switch color handler
  const handleColorChange = (newColor: string) => {
    setSelectedColor(newColor);
    setActiveImageIndex(0);

    const currentSizeAvailable = product.variants.some(
      (v) =>
        v.options?.Color === newColor &&
        v.options?.Size === selectedSize &&
        v.stock > 0,
    );

    if (!currentSizeAvailable) {
      const firstAvailable = allSizes.find((sz) => {
        const v = product.variants.find(
          (variant) =>
            variant.options?.Color === newColor &&
            variant.options?.Size === sz,
        );
        return v && v.stock > 0;
      });
      if (firstAvailable) {
        setSelectedSize(firstAvailable);
      }
    }
  };

  // Canonical server-computed integer paise pricing (Rule 1 & Rule 2)
  const resolvedPricing = activeVariant?.pricing || product.pricing;
  const finalPricePaise =
    resolvedPricing?.finalPrice ??
    (activeVariant ? activeVariant.pricePaise : product.basePricePaise);
  const compareAtPricePaise =
    resolvedPricing?.compareAtPrice ??
    activeVariant?.compareAtPricePaise ??
    (resolvedPricing?.finalPrice !== undefined &&
    resolvedPricing.basePrice > resolvedPricing.finalPrice
      ? resolvedPricing.basePrice
      : undefined);

  const discountPercent =
    resolvedPricing?.discountPercent ??
    (compareAtPricePaise && compareAtPricePaise > finalPricePaise
      ? Math.round(((compareAtPricePaise - finalPricePaise) / compareAtPricePaise) * 100)
      : 0);

  const isDiscounted =
    discountPercent > 0 &&
    Boolean(compareAtPricePaise && compareAtPricePaise > finalPricePaise);

  // Extract concise highlight points cleanly from description without inventing attributes
  const { highlightBullets, remainingDescription } = useMemo(() => {
    const raw = (product.description || "").trim();
    if (!raw) {
      return { highlightBullets: [] as string[], remainingDescription: "" };
    }
    const parts = raw
      .split(/(?:\r?\n|•|;|\.\s+)/)
      .map((s) => s.trim().replace(/\.$/, ""))
      .filter((s) => s.length >= 6 && s.length <= 90);

    if (parts.length >= 2) {
      return {
        highlightBullets: parts.slice(0, 4),
        remainingDescription: parts.length > 4 ? raw : "",
      };
    }

    return { highlightBullets: [] as string[], remainingDescription: raw };
  }, [product.description]);

  const handleAddToCart = async () => {
    if (isOutOfStock || !activeVariant || isAdding || isBuyingNow) return;
    setIsAdding(true);
    try {
      await addToCart(activeVariant._id, quantity, { openDrawer: true });
      setAddedToast(true);
      setTimeout(() => setAddedToast(false), 3500);
    } catch {
      // Handled in context
    } finally {
      setIsAdding(false);
    }
  };

  const handleBuyNow = async () => {
    if (isOutOfStock || !activeVariant || isAdding || isBuyingNow) return;
    setIsBuyingNow(true);
    try {
      await addToCart(activeVariant._id, quantity, { openDrawer: false });
      router.push("/checkout");
    } catch {
      setIsBuyingNow(false);
    }
  };

  const freeShippingDisplay = formatCurrency(
    shippingSettings.freeShippingThresholdPaise,
  ).replace(/\.00$/, "");
  const standardShippingDisplay = formatCurrency(
    shippingSettings.standardShippingPaise,
  ).replace(/\.00$/, "");
  const expressShippingDisplay = formatCurrency(
    shippingSettings.expressShippingPaise,
  ).replace(/\.00$/, "");
  const isComplimentaryStorewide =
    !shippingSettings.shippingEnabled ||
    shippingSettings.standardShippingPaise <= 0;
  const hasFreeThreshold =
    !isComplimentaryStorewide &&
    shippingSettings.freeShippingThresholdPaise > 0;

  const topLeftBadgeText = isOutOfStock
    ? "Sold Out"
    : product.activeCampaign?.badgeLabel ||
      (discountPercent > 0 ? `${discountPercent}% OFF` : null);

  return (
    <div className="bg-white min-h-screen font-sans text-[#10264B]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 sm:pt-8 sm:pb-20">
        {/* ===================================================================
            BREADCRUMB NAVIGATION
        =================================================================== */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 sm:mb-8 flex flex-wrap items-center gap-1.5 text-xs sm:text-[13px] text-neutral-500 font-medium"
        >
          <Link href="/" className="hover:text-[#10264B] transition-colors">
            Home
          </Link>
          <span className="text-neutral-300">/</span>
          <Link
            href={product.gender === "MEN" ? "/men" : "/kids"}
            className="hover:text-[#10264B] transition-colors"
          >
            {product.gender === "MEN" ? "Men's Wear" : "Kids' Wear"}
          </Link>
          {product.category && (
            <>
              <span className="text-neutral-300">/</span>
              <Link
                href={`/category/${product.category.slug}`}
                className="hover:text-[#10264B] transition-colors"
              >
                {product.category.name}
              </Link>
            </>
          )}
          <span className="text-neutral-300">/</span>
          <span className="text-[#10264B] font-semibold truncate max-w-[240px] sm:max-w-md">
            {product.name}
          </span>
        </nav>

        {/* ===================================================================
            MAIN TWO-COLUMN PDP GRID
        =================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* LEFT: VERTICAL THUMBNAILS + LARGE MAIN IMAGE */}
          <div className="lg:col-span-6 xl:col-span-7 flex flex-col-reverse sm:flex-row gap-3.5 sm:gap-4 items-start">
            {/* Thumbnail Rail (Left vertical on sm+, bottom horizontal on xs) */}
            {galleryImages.length > 1 && (
              <div className="w-full sm:w-[76px] lg:w-[84px] flex-shrink-0 flex flex-row sm:flex-col gap-2.5 sm:gap-3 overflow-x-auto sm:overflow-y-auto sm:max-h-[640px] no-scrollbar py-0.5">
                {galleryImages.map((img, idx) => {
                  const isActive = activeImageIndex === idx;
                  return (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      aria-label={`View image ${idx + 1} of ${galleryImages.length}`}
                      className={`relative w-[68px] sm:w-full aspect-square flex-shrink-0 overflow-hidden rounded-xl border-2 transition-all cursor-pointer bg-[#F4F5F7] ${
                        isActive
                          ? "border-[#F5B817] ring-2 ring-[#F5B817]/25 shadow-sm opacity-100"
                          : "border-neutral-200 opacity-75 hover:opacity-100 hover:border-[#10264B]/40"
                      }`}
                    >
                      <Image
                        src={img}
                        alt={`${product.name} thumbnail ${idx + 1}`}
                        fill
                        unoptimized
                        sizes="84px"
                        className="object-cover object-top"
                        onError={(e) => {
                          const target = e.currentTarget as HTMLImageElement;
                          target.src = "/images/products/linen-oxford-front.jpg";
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Main Large Product Photo */}
            <div className="relative flex-1 w-full aspect-[4/5] overflow-hidden rounded-2xl bg-[#F4F5F7] border border-neutral-200/80 shadow-[0_4px_20px_rgba(16,38,75,0.05)] group">
              <Image
                src={galleryImages[activeImageIndex] || galleryImages[0]}
                alt={`${product.name} - View ${activeImageIndex + 1}`}
                fill
                priority
                unoptimized
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                onError={(e) => {
                  const target = e.currentTarget as HTMLImageElement;
                  target.src = "/images/products/linen-oxford-front.jpg";
                }}
              />

              {/* Top-Left Pill Badge (Campaign / Discount / Sold Out) */}
              {topLeftBadgeText && (
                <div
                  className={`absolute top-4 left-4 px-3.5 py-1.5 rounded-full text-xs font-extrabold tracking-wide shadow-sm ${
                    isOutOfStock
                      ? "bg-[#10264B] text-white"
                      : "bg-[#F5B817] text-[#10264B]"
                  }`}
                >
                  {topLeftBadgeText}
                </div>
              )}

              {/* Top-Right Wishlist & Fullscreen Zoom Controls */}
              <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
                <WishlistButton
                  productId={product._id}
                  productName={product.name}
                  preferredColor={selectedColor}
                  preferredVariantId={activeVariant?._id}
                  className="w-10 h-10 rounded-xl shadow-md"
                />
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(true)}
                  aria-label="Expand product image"
                  className="w-10 h-10 rounded-xl bg-white/95 hover:bg-white text-[#10264B] border border-neutral-200/90 shadow-md flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: PRODUCT DETAILS & VARIANT CONTROLS */}
          <div className="lg:col-span-6 xl:col-span-5 space-y-5">
            {/* Eyebrow & Title */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-neutral-500">
                <span>
                  {product.category?.name ||
                    (product.gender === "MEN" ? "Men's Apparel" : "Kids' Apparel")}
                </span>
                {product.brand?.name && (
                  <>
                    <span className="text-neutral-300">•</span>
                    <span className="text-[#10264B]">{product.brand.name}</span>
                  </>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-tight text-[#10264B] leading-[1.18]">
                {product.name}
              </h1>
            </div>

            {/* Pricing Row (Matches Reference Layout) */}
            <div className="space-y-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-2xl sm:text-[30px] font-extrabold tracking-tight text-[#10264B]">
                  {formatCurrency(finalPricePaise)}
                </span>

                {isDiscounted && compareAtPricePaise && (
                  <>
                    <span className="text-sm sm:text-base font-semibold text-neutral-400 line-through">
                      MRP {formatCurrency(compareAtPricePaise)}
                    </span>
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F5B817] text-[#10264B] text-xs font-extrabold uppercase tracking-wide shadow-2xs">
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>

              {/* Tax, SKU & Real-Time Stock Indicator */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-neutral-500">
                <span>Inclusive of all taxes</span>
                {activeVariant && (
                  <>
                    <span className="text-neutral-300">•</span>
                    <span className="font-mono text-[11px] text-neutral-500">
                      SKU: {activeVariant.sku}
                    </span>
                    <span className="text-neutral-300">•</span>
                    <span
                      className={`font-bold ${
                        isOutOfStock
                          ? "text-red-600"
                          : currentStock <= 5
                          ? "text-amber-600"
                          : "text-emerald-700"
                      }`}
                    >
                      {isOutOfStock
                        ? "Out of Stock"
                        : currentStock <= 5
                        ? `Only ${currentStock} left in stock`
                        : "In Stock"}
                    </span>
                  </>
                )}
              </div>

              {/* Active Campaign Countdown Banner */}
              {product.activeCampaign && saleTimeText && saleTimeText !== "Ended" && (
                <div
                  role="timer"
                  aria-live="off"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F5B817]/15 border border-[#F5B817]/40 text-[#10264B] text-xs font-semibold"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F5B817]" />
                  <span>
                    {product.activeCampaign.name} ends in{" "}
                    <strong className="font-mono font-bold">{saleTimeText}</strong>
                  </span>
                </div>
              )}
            </div>

            {/* Product Highlights (Parsed cleanly from real DB product description) */}
            {highlightBullets.length > 0 ? (
              <ul className="space-y-2 pt-1 text-xs sm:text-[13px] font-medium text-neutral-700">
                {highlightBullets.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <svg
                      className="w-4 h-4 text-[#10264B] mt-0.5 flex-shrink-0"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <span className="leading-snug">{point}</span>
                  </li>
                ))}
              </ul>
            ) : (
              remainingDescription && (
                <p className="text-xs sm:text-[13.5px] text-neutral-600 leading-relaxed pt-1">
                  {remainingDescription}
                </p>
              )
            )}

            <div className="h-px bg-neutral-200/80" />

            {/* COLOR VARIANT SELECTOR */}
            {allColors.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs sm:text-[13px] font-bold text-[#10264B]">
                  Color:{" "}
                  <span className="font-semibold text-neutral-600">
                    {selectedColor}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {allColors.map((colorName) => {
                    const isSelected = selectedColor === colorName;
                    const swatchImg = hasDistinctColorImages
                      ? colorImageMap[colorName]?.[0]
                      : undefined;
                    const components = parseColorComponents(colorName);
                    const primaryHex = components[0] || getColorHex(colorName);
                    const secondaryHex = components[1];
                    const isLight = !swatchImg && isLightColor(primaryHex);

                    if (swatchImg) {
                      return (
                        <button
                          key={colorName}
                          type="button"
                          onClick={() => handleColorChange(colorName)}
                          title={colorName}
                          aria-label={`Select color ${colorName}`}
                          aria-pressed={isSelected}
                          className={`group relative w-12 h-14 rounded-xl overflow-hidden transition-all cursor-pointer bg-[#F4F5F7] ${
                            isSelected
                              ? "ring-2 ring-[#10264B] ring-offset-2 scale-[1.03] shadow-sm"
                              : "border border-neutral-200 hover:border-[#10264B]/60 hover:scale-105 opacity-90 hover:opacity-100"
                          }`}
                        >
                          <Image
                            src={swatchImg}
                            alt={colorName}
                            fill
                            unoptimized
                            sizes="56px"
                            className="object-cover object-top"
                          />
                          {isSelected && (
                            <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#10264B] text-[#F5B817] flex items-center justify-center shadow-xs">
                              <svg
                                className="w-2.5 h-2.5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={3}
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M4.5 12.75l6 6 9-13.5"
                                />
                              </svg>
                            </span>
                          )}
                        </button>
                      );
                    }

                    const swatchBg = secondaryHex
                      ? `linear-gradient(135deg, ${primaryHex} 50%, ${secondaryHex} 50%)`
                      : primaryHex;

                    return (
                      <button
                        key={colorName}
                        type="button"
                        onClick={() => handleColorChange(colorName)}
                        title={colorName}
                        aria-label={`Select color ${colorName}`}
                        aria-pressed={isSelected}
                        className={`relative w-10 h-10 rounded-xl transition-all cursor-pointer flex items-center justify-center ${
                          isSelected
                            ? "ring-2 ring-[#10264B] ring-offset-2 scale-[1.03] shadow-sm"
                            : "hover:scale-105 opacity-90 hover:opacity-100"
                        } ${
                          isLight
                            ? "border border-neutral-300"
                            : "border border-black/10"
                        }`}
                        style={{ background: swatchBg }}
                      >
                        {isSelected && (
                          <svg
                            className={`w-4 h-4 ${
                              isLight ? "text-[#10264B]" : "text-white drop-shadow-xs"
                            }`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2.5}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M4.5 12.75l6 6 9-13.5"
                            />
                          </svg>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SIZE VARIANT SELECTOR */}
            {allSizes.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs sm:text-[13px]">
                  <span className="font-bold text-[#10264B]">
                    Size:{" "}
                    <span className="font-semibold text-neutral-600">
                      {selectedSize}
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setIsSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#10264B] hover:text-[#F5B817] underline underline-offset-4 decoration-[#10264B]/40 hover:decoration-[#F5B817] transition-colors cursor-pointer"
                  >
                    Size Guide
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {allSizes.map((sz) => {
                    const variantForSize = product.variants.find((v) => {
                      const matchesColor =
                        !selectedColor || v.options?.Color === selectedColor;
                      return matchesColor && v.options?.Size === sz;
                    });

                    const hasInventory = Boolean(
                      variantForSize && variantForSize.stock > 0,
                    );
                    const isSelected = selectedSize === sz;

                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={!hasInventory}
                        onClick={() => setSelectedSize(sz)}
                        title={
                          hasInventory
                            ? `Select size ${sz}`
                            : `Size ${sz} is Out of Stock`
                        }
                        className={`min-w-[50px] h-11 px-3.5 rounded-lg border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                          isSelected
                            ? "border-2 border-[#10264B] bg-[#10264B] text-white shadow-xs"
                            : hasInventory
                            ? "border-neutral-300 bg-white text-[#10264B] hover:border-[#10264B]"
                            : "border-neutral-200 bg-neutral-100 text-neutral-400 cursor-not-allowed line-through opacity-60"
                        }`}
                      >
                        {sz}
                        {!hasInventory && (
                          <span className="sr-only">(Out of Stock)</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* QUANTITY STEPPER */}
            <div className="space-y-2">
              <span className="block text-xs sm:text-[13px] font-bold text-[#10264B]">
                Quantity:
              </span>
              <div className="inline-flex items-center rounded-lg border border-neutral-300 bg-white h-10">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1 || isOutOfStock}
                  aria-label="Decrease quantity"
                  className="w-10 h-full flex items-center justify-center text-neutral-600 hover:text-[#10264B] disabled:opacity-35 cursor-pointer"
                >
                  −
                </button>
                <span className="w-9 text-center text-sm font-bold text-[#10264B] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(currentStock, q + 1))}
                  disabled={quantity >= currentStock || isOutOfStock}
                  aria-label="Increase quantity"
                  className="w-10 h-full flex items-center justify-center text-neutral-600 hover:text-[#10264B] disabled:opacity-35 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* DUAL PRIMARY CTAs: ADD TO CART (Gold) + BUY NOW (Navy) + WISHLIST */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-col sm:flex-row items-stretch gap-3">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isOutOfStock || isAdding || isBuyingNow}
                  className="sm:flex-1 h-12 px-5 rounded-lg bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-xs sm:text-[13px] font-extrabold uppercase tracking-wider shadow-sm hover:shadow transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
                    />
                  </svg>
                  <span>
                    {isOutOfStock
                      ? "Sold Out"
                      : isAdding
                      ? "Adding..."
                      : "Add to Cart"}
                  </span>
                </button>

                <div className="flex items-stretch gap-2.5 sm:flex-1">
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    disabled={isOutOfStock || isAdding || isBuyingNow}
                    className="flex-1 h-12 px-5 rounded-lg bg-[#10264B] hover:bg-[#0A1A36] text-white text-xs sm:text-[13px] font-extrabold uppercase tracking-wider shadow-sm hover:shadow transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{isBuyingNow ? "Proceeding..." : "Buy Now"}</span>
                  </button>
                  <WishlistButton
                    productId={product._id}
                    productName={product.name}
                    preferredColor={selectedColor}
                    preferredVariantId={activeVariant?._id}
                    variant="square"
                    className="flex-shrink-0"
                  />
                </div>
              </div>

              {addedToast && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center justify-between gap-3">
                  <span>
                    ✓ Added {quantity} unit(s) of {product.name} ({selectedColor}
                    {selectedSize ? ` / ${selectedSize}` : ""}) to cart.
                  </span>
                  <Link
                    href="/cart"
                    className="underline font-bold whitespace-nowrap"
                  >
                    View Cart →
                  </Link>
                </div>
              )}
            </div>

            {/* STORE DELIVERY & RETURNS POLICY STRIP */}
            <div className="border-t border-neutral-200/90 pt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-neutral-700 font-medium">
                <div className="flex items-start gap-2.5">
                  <svg
                    className="w-4 h-4 text-[#10264B] flex-shrink-0 mt-0.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12"
                    />
                  </svg>
                  <span>
                    {isComplimentaryStorewide
                      ? "Complimentary Free Shipping on all orders"
                      : hasFreeThreshold
                      ? `Free Shipping on orders above ${freeShippingDisplay}`
                      : `Standard Shipping: ${standardShippingDisplay}`}
                  </span>
                </div>

                <div className="flex items-start gap-2.5">
                  <svg
                    className="w-4 h-4 text-[#10264B] flex-shrink-0 mt-0.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                    />
                  </svg>
                  <span>Easy 14-Day Returns &amp; Exchanges</span>
                </div>
              </div>

              {/* Shipping Charge Details Info Box */}
              <div className="rounded-xl bg-[#F8FAFC] border border-neutral-200/80 px-3.5 py-2.5 text-[11px] text-neutral-600 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-[#10264B]">Shipping Charges:</strong>{" "}
                    {isComplimentaryStorewide
                      ? "Free on every order"
                      : hasFreeThreshold
                      ? `${standardShippingDisplay} below ${freeShippingDisplay} • Free at ${freeShippingDisplay}+`
                      : `${standardShippingDisplay} flat standard shipping`}
                  </span>
                  <span className="font-semibold text-[#10264B]">
                    Est. Delivery: {shippingSettings.estimatedDeliveryText}
                  </span>
                </div>
                {shippingSettings.expressShippingEnabled && (
                  <p className="text-neutral-500">
                    Express priority dispatch available at checkout:{" "}
                    <strong className="text-[#10264B]">
                      {expressShippingDisplay}
                    </strong>{" "}
                    ({shippingSettings.expressDeliveryText})
                  </p>
                )}
              </div>
            </div>

            {/* Full Description Card (Shown cleanly when description is long / multi-paragraph) */}
            {highlightBullets.length > 0 && remainingDescription && (
              <div className="rounded-xl border border-neutral-200/80 bg-[#F8FAFC] p-4 space-y-1.5 text-xs">
                <h3 className="font-bold uppercase tracking-wider text-[#10264B]">
                  Product Overview
                </h3>
                <p className="text-neutral-600 leading-relaxed">
                  {remainingDescription}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          FULLSCREEN IMAGE ZOOM LIGHTBOX MODAL
      ===================================================================== */}
      {isLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded product photo gallery"
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-[70] bg-[#10264B]/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            aria-label="Close expanded view"
            className="absolute top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 rounded-full bg-white text-[#10264B] shadow-lg flex items-center justify-center hover:bg-[#F5B817] transition-colors cursor-pointer z-10"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl h-[75vh] sm:h-[82vh] rounded-2xl overflow-hidden bg-white shadow-2xl"
          >
            <Image
              src={galleryImages[activeImageIndex] || galleryImages[0]}
              alt={`${product.name} - Full View ${activeImageIndex + 1}`}
              fill
              unoptimized
              sizes="90vw"
              className="object-contain"
            />

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIndex(
                      (i) => (i - 1 + galleryImages.length) % galleryImages.length,
                    )
                  }
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-[#F5B817] text-[#10264B] shadow-md flex items-center justify-center transition-colors cursor-pointer"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIndex((i) => (i + 1) % galleryImages.length)
                  }
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-[#F5B817] text-[#10264B] shadow-md flex items-center justify-center transition-colors cursor-pointer"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          INTERACTIVE SIZE GUIDE MODAL
      ===================================================================== */}
      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
        product={product}
        selectedSize={selectedSize}
        onSelectSize={(sz) => {
          if (allSizes.includes(sz)) {
            setSelectedSize(sz);
          }
        }}
      />
    </div>
  );
}
