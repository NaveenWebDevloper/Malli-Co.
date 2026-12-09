"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { PriceTag } from "./PriceTag";
import { WishlistButton } from "./WishlistButton";
import { useCart } from "@/components/store/CartContext";
import type { CatalogProductItem } from "@/lib/catalog";
import { getColorHex } from "@/lib/collections";
import { parseColorComponents } from "@/lib/colors";

export interface ProductCardProps {
  product: CatalogProductItem;
  className?: string;
}

export function ProductCard({ product, className = "" }: ProductCardProps) {
  const { addToCart } = useCart();
  const [isSizePickerOpen, setIsSizePickerOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [activeSwatchImage, setActiveSwatchImage] = useState<string | null>(null);
  const [selectedColorName, setSelectedColorName] = useState<string | null>(null);

  const defaultDisplayImage =
    product.firstImage || product.images?.[0] || "/images/placeholder.jpg";
  const displayImage = activeSwatchImage || defaultDisplayImage;
  const hoverImage = activeSwatchImage
    ? activeSwatchImage
    : product.secondImage ||
      (product.images && product.images.length > 1 ? product.images[1] : defaultDisplayImage);
  const hasMultipleImages = !activeSwatchImage && hoverImage !== displayImage;

  const productHref = selectedColorName
    ? `/product/${product.slug}?color=${encodeURIComponent(selectedColorName)}`
    : `/product/${product.slug}`;

  const isNewDrop = product.createdAt
    ? Date.now() - new Date(product.createdAt).getTime() < 14 * 24 * 60 * 60 * 1000
    : false;

  const swatches =
    product.colorSwatches && product.colorSwatches.length > 0
      ? product.colorSwatches
      : (product.availableColors || []).map((c) => ({
          name: c,
          hex: getColorHex(c),
        }));

  const handleQuickAdd = async (size: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setSelectedSize(size);
    setIsAdding(true);

    const targetVariant =
      product.variants?.find((v) => {
        const vSize = v.options?.Size || v.options?.size;
        const vColor = v.options?.Color || v.options?.color;
        const colorOk =
          !selectedColorName ||
          (vColor && vColor.toLowerCase() === selectedColorName.toLowerCase());
        return vSize === size && colorOk && v.stock > 0;
      }) ||
      product.variants?.find((v) => {
        const vSize = v.options?.Size || v.options?.size;
        return vSize === size && v.stock > 0;
      }) ||
      product.variants?.[0];

    const variantId = targetVariant?._id || `${product._id}-${size}`;

    try {
      await addToCart(variantId, 1);
      setAddedSuccess(true);
      setTimeout(() => {
        setAddedSuccess(false);
        setIsSizePickerOpen(false);
      }, 650);
    } catch (err) {
      console.error("Quick add failed:", err);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div
      className={`group relative flex flex-col rounded-2xl bg-white border border-neutral-200/80 shadow-[0_2px_10px_rgba(16,38,75,0.03)] hover:shadow-[0_10px_24px_rgba(16,38,75,0.08)] hover:border-[#10264B]/20 transition-all duration-300 overflow-hidden font-sans min-w-0 ${className}`}
    >
      {/* =========================================================================
          THUMBNAIL CONTAINER
      ========================================================================= */}
      <div className="relative aspect-[4/5] m-2 mb-0 overflow-hidden rounded-xl bg-[#F4F5F7]">
        <Link href={productHref} className="block w-full h-full">
          <Image
            src={displayImage}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className={`object-cover object-top transition-all duration-700 ease-out ${
              hasMultipleImages
                ? "group-hover:opacity-0 group-hover:scale-105"
                : "group-hover:scale-105"
            }`}
          />

          {hasMultipleImages && (
            <Image
              src={hoverImage}
              alt={`${product.name} alternate view`}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="absolute inset-0 object-cover object-top opacity-0 transition-all duration-700 ease-out group-hover:opacity-100 group-hover:scale-105"
            />
          )}
        </Link>

        {/* Top-Left Minimal Status Badges */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1 items-start pointer-events-none">
          {!product.hasStock ? (
            <span className="bg-neutral-900/90 text-white text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-md backdrop-blur-xs">
              Sold Out
            </span>
          ) : isNewDrop ? (
            <span className="bg-[#10264B]/90 text-white text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md backdrop-blur-xs">
              New
            </span>
          ) : null}
        </div>

        {/* Top-Right Wishlist Heart Toggle */}
        <WishlistButton
          productId={product._id}
          productName={product.name}
          preferredColor={selectedColorName ?? undefined}
          className="absolute top-2.5 right-2.5 z-20"
        />

        {/* Quick-Add "+" Button (Bottom-Right) */}
        {product.hasStock && (
          <div className="absolute bottom-2.5 right-2.5 z-20">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsSizePickerOpen((prev) => !prev);
              }}
              aria-label={`Quick add ${product.name} to bag`}
              aria-expanded={isSizePickerOpen}
              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shadow-md transition-all duration-200 cursor-pointer active:scale-95 ${
                isSizePickerOpen
                  ? "bg-[#10264B] text-white rotate-45"
                  : "bg-[#F5B817] text-[#10264B] border border-[#F5B817] hover:bg-white hover:text-[#10264B] hover:border-neutral-200"
              }`}
            >
              +
            </button>
          </div>
        )}

        {/* Inline Quick-Add Size Picker Popover */}
        {isSizePickerOpen && (
          <div
            className="absolute inset-x-2.5 bottom-12 z-30 bg-white rounded-xl p-2.5 border border-neutral-200 shadow-xl animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-neutral-100">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#10264B]">
                Quick Add Size
              </span>
              <button
                type="button"
                onClick={() => setIsSizePickerOpen(false)}
                className="text-neutral-400 hover:text-[#10264B] text-xs font-bold px-1 cursor-pointer"
                aria-label="Close size picker"
              >
                ✕
              </button>
            </div>

            {product.availableSizes.length > 0 ? (
              <div className="grid grid-cols-4 gap-1">
                {product.availableSizes.map((sz) => {
                  const variant = product.variants?.find((v) => {
                    const s = v.options?.Size || v.options?.size;
                    return s === sz;
                  });
                  const isOutOfStock = variant ? variant.stock <= 0 : false;
                  const isCurrent = selectedSize === sz && isAdding;

                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={isOutOfStock || isAdding}
                      onClick={(e) => handleQuickAdd(sz, e)}
                      className={`py-1 text-center text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                        isOutOfStock
                          ? "bg-neutral-100 text-neutral-300 line-through cursor-not-allowed"
                          : isCurrent
                          ? "bg-[#10264B] text-white"
                          : "bg-neutral-50 text-[#10264B] border border-neutral-200 hover:bg-[#F5B817] hover:border-[#F5B817]"
                      }`}
                    >
                      {isCurrent ? "..." : sz}
                    </button>
                  );
                })}
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => handleQuickAdd("Standard", e)}
                disabled={isAdding}
                className="w-full py-1.5 bg-[#F5B817] text-[#10264B] text-xs font-bold rounded-lg hover:bg-[#E5A707] cursor-pointer"
              >
                {isAdding ? "Adding..." : "Add to Cart"}
              </button>
            )}

            {addedSuccess && (
              <p className="mt-1.5 text-center text-[10px] font-bold text-emerald-700">
                ✓ Added to bag
              </p>
            )}
          </div>
        )}
      </div>

      {/* =========================================================================
          PRODUCT DETAILS FOOTER
      ========================================================================= */}
      <div className="px-3 pt-2.5 pb-3.5 flex flex-col flex-1 justify-between gap-1.5 min-w-0">
        <div>
          <Link
            href={productHref}
            title={product.name}
            className="block text-[13px] sm:text-sm font-bold text-[#10264B] hover:text-[#1C3E6D] truncate transition-colors"
          >
            {product.name}
          </Link>

          {/* Visual Color Swatches (Mini garment photos when distinct per color, else color dots) */}
          {swatches.length > 1 && (
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap" aria-label="Available colors">
              {swatches.slice(0, 4).map((swatch) => {
                const comps = parseColorComponents(swatch.name);
                const swatchBg =
                  comps.length > 1
                    ? `linear-gradient(135deg, ${comps[0]} 50%, ${comps[1]} 50%)`
                    : comps[0] || swatch.hex;
                const swatchImg =
                  "image" in swatch && typeof swatch.image === "string"
                    ? swatch.image
                    : undefined;
                const isActive =
                  selectedColorName === swatch.name ||
                  Boolean(swatchImg && activeSwatchImage === swatchImg);

                return swatchImg ? (
                  <button
                    key={swatch.name}
                    type="button"
                    title={swatch.name}
                    aria-label={`Preview ${swatch.name}`}
                    onMouseEnter={() => {
                      setActiveSwatchImage(swatchImg);
                      setSelectedColorName(swatch.name);
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (selectedColorName === swatch.name) {
                        setActiveSwatchImage(null);
                        setSelectedColorName(null);
                      } else {
                        setActiveSwatchImage(swatchImg);
                        setSelectedColorName(swatch.name);
                      }
                    }}
                    className={`relative w-6 h-7 rounded-md overflow-hidden border transition-all cursor-pointer bg-[#F4F5F7] ${
                      isActive
                        ? "border-[#10264B] ring-1 ring-[#10264B] scale-105 shadow-2xs"
                        : "border-neutral-200 hover:border-[#10264B]/60 hover:scale-105"
                    }`}
                  >
                    <Image
                      src={swatchImg}
                      alt={swatch.name}
                      fill
                      sizes="28px"
                      className="object-cover object-top"
                    />
                  </button>
                ) : (
                  <button
                    key={swatch.name}
                    type="button"
                    title={swatch.name}
                    aria-label={`Select ${swatch.name}`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedColorName((prev) =>
                        prev === swatch.name ? null : swatch.name,
                      );
                    }}
                    className={`inline-block w-3 h-3 rounded-full border transition-transform cursor-pointer ${
                      selectedColorName === swatch.name
                        ? "border-[#10264B] ring-1 ring-[#10264B] scale-110"
                        : "border-black/15 hover:scale-110"
                    }`}
                    style={{ background: swatchBg }}
                  />
                );
              })}
              {swatches.length > 4 && (
                <span className="text-[10px] text-neutral-500 font-semibold">
                  +{swatches.length - 4}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="pt-0.5 w-full">
          <PriceTag
            pricing={product.pricing}
            finalPricePaise={product.basePricePaise}
            compareAtPricePaise={product.compareAtPricePaise}
            size="sm"
            spread
          />
        </div>
      </div>
    </div>
  );
}

export default ProductCard;
