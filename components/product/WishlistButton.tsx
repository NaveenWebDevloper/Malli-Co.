"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useWishlist } from "@/components/store/WishlistContext";

export interface WishlistButtonProps {
  productId: string;
  productName?: string;
  preferredColor?: string;
  preferredVariantId?: string;
  size?: "sm" | "md" | "lg";
  variant?: "floating" | "square";
  className?: string;
}

export function WishlistButton({
  productId,
  productName,
  preferredColor,
  preferredVariantId,
  size = "md",
  variant = "floating",
  className = "",
}: WishlistButtonProps) {
  const prefersReducedMotion = useReducedMotion();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const saved = isWishlisted(productId);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    void toggleWishlist({
      productId,
      preferredColor,
      preferredVariantId,
    });
  };

  const stopPointerPropagation = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
  };

  const label = saved
    ? `Remove ${productName || "item"} from wishlist`
    : `Save ${productName || "item"} to wishlist`;

  const sizeClasses =
    variant === "square"
      ? "h-12 w-12 rounded-lg"
      : size === "sm"
      ? "w-7 h-7 rounded-full"
      : "w-8 h-8 sm:w-9 sm:h-9 rounded-full";

  const iconClasses =
    size === "sm"
      ? "w-3.5 h-3.5"
      : variant === "square"
      ? "w-5 h-5"
      : "w-4 h-4";

  const surfaceClasses =
    variant === "square"
      ? saved
        ? "border-2 border-[#E11D48]/30 bg-[#FFF1F2] text-[#E11D48] hover:bg-[#FFE4E6]"
        : "border border-neutral-300 bg-white text-[#10264B] hover:border-[#10264B] hover:bg-[#F8FAFC]"
      : saved
      ? "bg-white text-[#E11D48] border border-[#E11D48]/25 shadow-md"
      : "bg-white/95 backdrop-blur-xs text-[#10264B] border border-neutral-200/90 hover:text-[#E11D48] hover:border-neutral-300 shadow-sm";

  return (
    <button
      type="button"
      onClick={handleClick}
      onPointerDown={stopPointerPropagation}
      aria-label={label}
      aria-pressed={saved}
      title={label}
      className={`inline-flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B817] ${sizeClasses} ${surfaceClasses} ${className}`}
    >
      <motion.svg
        key={saved ? "saved" : "unsaved"}
        initial={prefersReducedMotion ? false : { scale: saved ? 0.72 : 0.92 }}
        animate={prefersReducedMotion ? undefined : { scale: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 20 }}
        viewBox="0 0 24 24"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={saved ? 1.8 : 2}
        className={iconClasses}
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
        />
      </motion.svg>
    </button>
  );
}

export default WishlistButton;

