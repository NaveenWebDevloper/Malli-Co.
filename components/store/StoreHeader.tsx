"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";
import { useCart } from "./CartContext";
import { useWishlist } from "./WishlistContext";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/currency";

export interface NavCategoryLink {
  name: string;
  slug: string;
}

export interface HeaderNavData {
  kidsCategories: NavCategoryLink[];
  menCategories: NavCategoryLink[];
  bestSellersHref: string;
  offersHref: string;
  offersLabel?: string;
  hasLiveOffer?: boolean;
}

export interface StoreHeaderProps {
  isAdmin?: boolean;
  navData?: HeaderNavData;
}

interface SearchPreviewItem {
  _id: string;
  name: string;
  slug: string;
  firstImage: string;
  basePricePaise: number;
  pricing?: {
    finalPrice?: number;
    compareAtPrice?: number;
    discountPercent?: number;
  };
  category?: { name: string };
}

export function StoreHeader({ isAdmin = false, navData }: StoreHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { itemCount } = useCart();
  const { itemCount: wishlistCount } = useWishlist();
  const prefersReducedMotion = useReducedMotion();

  // Scroll & visibility states
  const { scrollY } = useScroll();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const lastScrollY = useRef(0);

  // Search state
  const [searchQuery, setSearchQuery] = useState(() => searchParams?.get("q") || "");
  const [searchResults, setSearchResults] = useState<SearchPreviewItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Dropdown & mobile drawer states
  const [openDropdown, setOpenDropdown] = useState<"kids" | "men" | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mobileSubmenu, setMobileSubmenu] = useState<"kids" | "men" | null>(null);

  // Cart & wishlist badge animation state
  const prevCount = useRef(itemCount);
  const [cartBadgePopping, setCartBadgePopping] = useState(false);
  const [cartIconShaking, setCartIconShaking] = useState(false);
  const prevWishlistCount = useRef(wishlistCount);
  const [wishlistBadgePopping, setWishlistBadgePopping] = useState(false);

  // Sync URL `q` into input when visiting /search
  useEffect(() => {
    const q = searchParams?.get("q");
    if (typeof q === "string") {
      setSearchQuery(q);
    }
  }, [searchParams]);

  // Cart bounce trigger
  useEffect(() => {
    if (itemCount !== prevCount.current) {
      prevCount.current = itemCount;
      if (!prefersReducedMotion) {
        setCartBadgePopping(true);
        setCartIconShaking(true);
        const t1 = setTimeout(() => setCartBadgePopping(false), 400);
        const t2 = setTimeout(() => setCartIconShaking(false), 450);
        return () => {
          clearTimeout(t1);
          clearTimeout(t2);
        };
      }
    }
  }, [itemCount, prefersReducedMotion]);

  // Wishlist badge pop trigger
  useEffect(() => {
    if (wishlistCount !== prevWishlistCount.current) {
      const increased = wishlistCount > prevWishlistCount.current;
      prevWishlistCount.current = wishlistCount;
      if (increased && !prefersReducedMotion) {
        setWishlistBadgePopping(true);
        const t = setTimeout(() => setWishlistBadgePopping(false), 380);
        return () => clearTimeout(t);
      }
    }
  }, [wishlistCount, prefersReducedMotion]);

  // Scroll direction detection
  useMotionValueEvent(scrollY, "change", (latest) => {
    setIsScrolled(latest > 60);

    const diff = latest - lastScrollY.current;
    if (latest > 160 && diff > 12) {
      setIsHidden(true);
      setIsSearchFocused(false);
      setOpenDropdown(null);
    } else if (diff < -6 || latest < 60) {
      setIsHidden(false);
    }
    lastScrollY.current = latest;
  });

  // Close menus & dropdowns on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setOpenDropdown(null);
    setIsSearchFocused(false);
  }, [pathname]);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Debounced live search preview via GET /api/products
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/products?search=${encodeURIComponent(trimmed)}&limit=5`,
          { signal: controller.signal },
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(Array.isArray(data.products) ? data.products : []);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setSearchResults([]);
        }
      } finally {
        setIsSearching(false);
      }
    }, 240);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setIsSearchFocused(false);
    setIsMobileMenuOpen(false);
    if (trimmed) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/search");
    }
  };

  const kidsCategories = navData?.kidsCategories || [];
  const menCategories = navData?.menCategories || [];
  const bestSellersHref = navData?.bestSellersHref || "/collections";
  const offersHref = navData?.offersHref || "/collections";

  const isHomeActive = pathname === "/";
  const isKidsActive = pathname === "/kids" || pathname?.startsWith("/kids/");
  const isMenActive = pathname === "/men" || pathname?.startsWith("/men/");
  const isNewArrivalsActive =
    pathname === "/search" && searchParams?.get("sort") === "newest";
  const isBestSellersActive =
    pathname === "/collections" || pathname?.startsWith("/collections/");
  const isOffersActive = pathname?.startsWith("/sale/");

  return (
    <>
      <motion.header
        initial={{ y: -24, opacity: 0 }}
        animate={{
          y: isHidden ? -160 : 0,
          opacity: 1,
        }}
        transition={{
          type: "spring",
          stiffness: prefersReducedMotion ? 1000 : 380,
          damping: prefersReducedMotion ? 100 : 32,
        }}
        className={cn(
          "fixed inset-x-0 z-50 w-full bg-white transition-[top,box-shadow,border-color] duration-300 ease-out",
          "border-b border-neutral-200/90",
          isScrolled
            ? "top-0 shadow-[0_6px_24px_rgba(16,38,75,0.08)]"
            : "top-[var(--announcement-height,36px)] shadow-[0_2px_10px_rgba(16,38,75,0.04)]",
        )}
        role="banner"
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* =================================================================
              ROW 1: LOGO + CENTER SEARCH BAR + ACCOUNT & CART ACTIONS
          ================================================================= */}
          <div className="h-[62px] sm:h-[64px] lg:h-[70px] xl:h-[74px] flex items-center justify-between gap-3 sm:gap-6">
            {/* Left: Mobile Menu Trigger + Brand Logo */}
            <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden w-9 h-9 flex flex-col items-center justify-center space-y-1.5 text-[#10264B] rounded-lg hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-[#F5B817] focus-visible:outline-none"
                aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={isMobileMenuOpen}
              >
                <motion.span
                  animate={isMobileMenuOpen ? { rotate: 45, y: 6.5 } : { rotate: 0, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="w-5 h-[2px] bg-[#10264B] block rounded-full"
                />
                <motion.span
                  animate={isMobileMenuOpen ? { opacity: 0 } : { opacity: 1 }}
                  transition={{ duration: 0.15 }}
                  className="w-5 h-[2px] bg-[#10264B] block rounded-full"
                />
                <motion.span
                  animate={isMobileMenuOpen ? { rotate: -45, y: -6.5 } : { rotate: 0, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="w-5 h-[2px] bg-[#10264B] block rounded-full"
                />
              </button>

              <Link
                href="/"
                className="group flex items-center focus-visible:ring-2 focus-visible:ring-[#F5B817] focus-visible:outline-none rounded-lg transition-transform duration-200 hover:scale-[1.01] active:scale-[0.98]"
                aria-label="Malli & Co. Home"
              >
                {/* Mobile Emblem Logo (< lg) */}
                <Image
                  src="/images/logo-mobile-v2.png"
                  alt="Malli & Co. — Kids & Men's Fashion Hub"
                  width={187}
                  height={205}
                  priority
                  className="block lg:hidden object-contain w-auto h-[46px] sm:h-[50px] rounded-md"
                />

                {/* Desktop Logo (lg+) */}
                <Image
                  src="/images/logo-desktop.png"
                  alt="Malli & Co. — Kids & Men's Fashion Hub"
                  width={500}
                  height={167}
                  priority
                  className="hidden lg:block object-contain w-auto h-[50px] xl:h-[54px]"
                />
              </Link>
            </div>

            {/* Center: Desktop Search Bar */}
            <div
              ref={searchContainerRef}
              className="hidden lg:block relative flex-1 max-w-[540px] xl:max-w-[600px] mx-auto"
            >
              <form
                onSubmit={handleSearchSubmit}
                role="search"
                aria-label="Search store products"
                className="flex items-stretch h-[42px] rounded-lg border border-neutral-300 bg-white focus-within:border-[#10264B] focus-within:ring-2 focus-within:ring-[#10264B]/10 transition-all overflow-hidden shadow-[0_1px_2px_rgba(16,38,75,0.03)]"
              >
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setIsSearchFocused(true)}
                  placeholder="Search for shirts, tshirts, jeans, kids wear..."
                  aria-label="Search for shirts, tshirts, jeans, kids wear"
                  className="flex-1 min-w-0 px-4 text-xs sm:text-[13px] font-medium text-[#10264B] placeholder:text-neutral-400 bg-transparent focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSearchResults([]);
                    }}
                    aria-label="Clear search text"
                    className="px-2.5 text-neutral-400 hover:text-[#10264B] transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Search"
                  className="w-12 flex items-center justify-center bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] transition-colors cursor-pointer flex-shrink-0"
                >
                  <svg
                    className="w-[18px] h-[18px]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                    />
                  </svg>
                </button>
              </form>

              {/* Live Search Results Dropdown */}
              {isSearchFocused && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-[calc(100%+6px)] rounded-xl bg-white border border-neutral-200 shadow-xl overflow-hidden z-50">
                  {isSearching ? (
                    <div className="px-4 py-4 text-xs font-medium text-neutral-500">
                      Searching catalog...
                    </div>
                  ) : searchResults.length > 0 ? (
                    <div>
                      <div className="divide-y divide-neutral-100">
                        {searchResults.map((item) => {
                          const displayPrice =
                            item.pricing?.finalPrice ?? item.basePricePaise;
                          return (
                            <Link
                              key={item._id}
                              href={`/product/${item.slug}`}
                              onClick={() => setIsSearchFocused(false)}
                              className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#F8FAFC] transition-colors"
                            >
                              <div className="relative w-10 h-12 rounded-md overflow-hidden bg-neutral-100 flex-shrink-0">
                                <Image
                                  src={item.firstImage || "/images/placeholder.jpg"}
                                  alt={item.name}
                                  fill
                                  sizes="40px"
                                  className="object-cover object-top"
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-[#10264B] truncate">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-neutral-500 truncate">
                                  {item.category?.name || "Malli & Co."}
                                </p>
                              </div>
                              <div className="text-xs font-bold text-[#10264B] whitespace-nowrap">
                                {formatCurrency(displayPrice)}
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="w-full px-4 py-2.5 bg-[#F8FAFC] hover:bg-neutral-100 border-t border-neutral-200 text-xs font-bold text-[#10264B] text-center transition-colors cursor-pointer"
                      >
                        View all results for &ldquo;{searchQuery.trim()}&rdquo; &rarr;
                      </button>
                    </div>
                  ) : (
                    <div className="px-4 py-4 text-xs text-neutral-500">
                      No matching products found for &ldquo;{searchQuery.trim()}&rdquo;.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right: Admin Badge, Account, Wishlist & Cart Labeled Actions */}
            <div className="flex items-center gap-1.5 sm:gap-5 flex-shrink-0">
              {isAdmin && (
                <Link
                  href="/admin"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5B817]/15 text-[#10264B] border border-[#F5B817]/50 text-[11px] font-bold uppercase tracking-wider hover:bg-[#F5B817]/25 transition-colors focus-visible:ring-2 focus-visible:ring-[#F5B817]"
                  title="Admin Management Console"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10264B] animate-pulse" />
                  <span>Admin</span>
                </Link>
              )}

              {/* Account Action */}
              <Link
                href="/account"
                aria-label="Customer Account and Orders"
                className="group flex flex-col items-center justify-center px-1.5 sm:px-2 py-1 rounded-lg text-[#10264B] hover:text-[#10264B]/80 hover:bg-neutral-50 transition-colors focus-visible:ring-2 focus-visible:ring-[#F5B817] focus-visible:outline-none"
              >
                <svg
                  className="w-[21px] h-[21px] transition-transform duration-200 group-hover:scale-105"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                  />
                </svg>
                <span className="hidden sm:block text-[11px] font-semibold mt-0.5 tracking-tight">
                  Account
                </span>
              </Link>

              {/* Wishlist Action */}
              <Link
                href="/wishlist"
                aria-label={`Saved Wishlist with ${wishlistCount} items`}
                className="group relative flex flex-col items-center justify-center px-1.5 sm:px-2 py-1 rounded-lg text-[#10264B] hover:text-[#10264B]/80 hover:bg-neutral-50 transition-colors focus-visible:ring-2 focus-visible:ring-[#F5B817] focus-visible:outline-none"
              >
                <div className="relative">
                  <svg
                    className="w-[21px] h-[21px] transition-transform duration-200 group-hover:scale-105"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
                    />
                  </svg>

                  {wishlistCount > 0 && (
                    <motion.span
                      key={wishlistCount}
                      initial={prefersReducedMotion ? false : { scale: 0.6, opacity: 0 }}
                      animate={{
                        scale: wishlistBadgePopping ? 1.3 : 1,
                        opacity: 1,
                      }}
                      transition={{ type: "spring", stiffness: 500, damping: 18 }}
                      className="absolute -top-1.5 -right-2.5 flex h-[18px] min-w-[18px] px-1 items-center justify-center rounded-full bg-[#F5B817] text-[10px] font-extrabold text-[#10264B] shadow-2xs ring-2 ring-white"
                    >
                      {wishlistCount}
                    </motion.span>
                  )}
                </div>
                <span className="hidden sm:block text-[11px] font-semibold mt-0.5 tracking-tight">
                  Wishlist
                </span>
              </Link>

              {/* Cart Action (Full-Page Cart Route) */}
              <Link
                href="/cart"
                aria-label={`Shopping Cart with ${itemCount} items`}
                className="group relative flex flex-col items-center justify-center px-1.5 sm:px-2 py-1 rounded-lg text-[#10264B] hover:text-[#10264B]/80 hover:bg-neutral-50 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#F5B817] focus-visible:outline-none"
              >
                <div className="relative">
                  <motion.div
                    animate={
                      cartIconShaking
                        ? { rotate: [0, -9, 9, -6, 6, 0] }
                        : { rotate: 0 }
                    }
                    transition={{ duration: 0.35, ease: "easeInOut" }}
                  >
                    <svg
                      className="w-[21px] h-[21px] transition-transform duration-200 group-hover:scale-105"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
                      />
                    </svg>
                  </motion.div>

                  {/* Gold Count Badge */}
                  <AnimatePresence>
                    <motion.span
                      key={itemCount}
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{
                        scale: cartBadgePopping ? 1.3 : 1,
                        opacity: 1,
                      }}
                      transition={{ type: "spring", stiffness: 500, damping: 18 }}
                      className="absolute -top-1.5 -right-2.5 flex h-[18px] min-w-[18px] px-1 items-center justify-center rounded-full bg-[#F5B817] text-[10px] font-extrabold text-[#10264B] shadow-2xs ring-2 ring-white"
                    >
                      {itemCount}
                    </motion.span>
                  </AnimatePresence>
                </div>
                <span className="hidden sm:block text-[11px] font-semibold mt-0.5 tracking-tight">
                  Cart
                </span>
              </Link>
            </div>
          </div>

          {/* =================================================================
              MOBILE SEARCH BAR ROW (< lg)
          ================================================================= */}
          <div className="lg:hidden pb-2.5 pt-0.5">
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              aria-label="Search store products"
              className="flex items-stretch h-[38px] rounded-lg border border-neutral-300 bg-[#F8FAFC] focus-within:bg-white focus-within:border-[#10264B] transition-all overflow-hidden"
            >
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search shirts, tshirts, jeans, kids wear..."
                aria-label="Search shirts, tshirts, jeans, kids wear"
                className="flex-1 min-w-0 px-3.5 text-xs font-medium text-[#10264B] placeholder:text-neutral-400 bg-transparent focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="w-10 flex items-center justify-center bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] transition-colors flex-shrink-0"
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
                    d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                  />
                </svg>
              </button>
            </form>
          </div>
        </div>

        {/* ===================================================================
            ROW 2: DESKTOP CENTERED NAVIGATION BAR (lg+)
        =================================================================== */}
        <nav
          className="hidden lg:block border-t border-neutral-100 bg-white"
          role="navigation"
          aria-label="Main Store Navigation"
          onMouseLeave={() => setOpenDropdown(null)}
        >
          <div className="max-w-[1440px] mx-auto px-6 lg:px-8 h-[44px] flex items-center justify-center gap-7 xl:gap-9">
            {/* Home */}
            <Link
              href="/"
              className={cn(
                "relative h-full inline-flex items-center text-[13.5px] font-semibold transition-colors",
                isHomeActive
                  ? "text-[#10264B]"
                  : "text-neutral-700 hover:text-[#10264B]",
              )}
            >
              <span>Home</span>
              {isHomeActive && (
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-t-full bg-[#F5B817]" />
              )}
            </Link>

            {/* Kids Wear Dropdown */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => {
                setOpenDropdown("kids");
                router.prefetch("/kids");
              }}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <Link
                href="/kids"
                className={cn(
                  "relative h-full inline-flex items-center gap-1 text-[13.5px] font-semibold transition-colors",
                  isKidsActive || openDropdown === "kids"
                    ? "text-[#10264B]"
                    : "text-neutral-700 hover:text-[#10264B]",
                )}
              >
                <span>Kids Wear</span>
                <svg
                  className={cn(
                    "w-3.5 h-3.5 text-neutral-500 transition-transform duration-200",
                    openDropdown === "kids" && "rotate-180 text-[#10264B]",
                  )}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
                {isKidsActive && (
                  <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-t-full bg-[#F5B817]" />
                )}
              </Link>

              {openDropdown === "kids" && (
                <div className="absolute left-0 top-full w-60 pt-1 z-50">
                  <div className="rounded-xl bg-white border border-neutral-200/90 shadow-xl py-2 overflow-hidden">
                    <Link
                      href="/kids"
                      onClick={() => setOpenDropdown(null)}
                      className="block px-4 py-2 text-xs font-bold text-[#10264B] hover:bg-[#F8FAFC] border-b border-neutral-100"
                    >
                      All Kids&apos; Wear &rarr;
                    </Link>
                    {kidsCategories.map((cat) => (
                      <Link
                        key={cat.slug}
                        href={`/category/${cat.slug}`}
                        onClick={() => setOpenDropdown(null)}
                        className="block px-4 py-2 text-xs font-medium text-neutral-700 hover:text-[#10264B] hover:bg-[#F8FAFC] transition-colors"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Men's Wear Dropdown */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => {
                setOpenDropdown("men");
                router.prefetch("/men");
              }}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <Link
                href="/men"
                className={cn(
                  "relative h-full inline-flex items-center gap-1 text-[13.5px] font-semibold transition-colors",
                  isMenActive || openDropdown === "men"
                    ? "text-[#10264B]"
                    : "text-neutral-700 hover:text-[#10264B]",
                )}
              >
                <span>Men&apos;s Wear</span>
                <svg
                  className={cn(
                    "w-3.5 h-3.5 text-neutral-500 transition-transform duration-200",
                    openDropdown === "men" && "rotate-180 text-[#10264B]",
                  )}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
                {isMenActive && (
                  <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-t-full bg-[#F5B817]" />
                )}
              </Link>

              {openDropdown === "men" && (
                <div className="absolute left-0 top-full w-60 pt-1 z-50">
                  <div className="rounded-xl bg-white border border-neutral-200/90 shadow-xl py-2 overflow-hidden">
                    <Link
                      href="/men"
                      onClick={() => setOpenDropdown(null)}
                      className="block px-4 py-2 text-xs font-bold text-[#10264B] hover:bg-[#F8FAFC] border-b border-neutral-100"
                    >
                      All Men&apos;s Wear &rarr;
                    </Link>
                    {menCategories.map((cat) => (
                      <Link
                        key={cat.slug}
                        href={`/category/${cat.slug}`}
                        onClick={() => setOpenDropdown(null)}
                        className="block px-4 py-2 text-xs font-medium text-neutral-700 hover:text-[#10264B] hover:bg-[#F8FAFC] transition-colors"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* New Arrivals */}
            <Link
              href="/search?sort=newest"
              className={cn(
                "relative h-full inline-flex items-center text-[13.5px] font-semibold transition-colors",
                isNewArrivalsActive
                  ? "text-[#10264B]"
                  : "text-neutral-700 hover:text-[#10264B]",
              )}
            >
              <span>New Arrivals</span>
              {isNewArrivalsActive && (
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-t-full bg-[#F5B817]" />
              )}
            </Link>

            {/* Best Sellers */}
            <Link
              href={bestSellersHref}
              className={cn(
                "relative h-full inline-flex items-center text-[13.5px] font-semibold transition-colors",
                isBestSellersActive
                  ? "text-[#10264B]"
                  : "text-neutral-700 hover:text-[#10264B]",
              )}
            >
              <span>Best Sellers</span>
              {isBestSellersActive && (
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-t-full bg-[#F5B817]" />
              )}
            </Link>

            {/* Offers */}
            <Link
              href={offersHref}
              className={cn(
                "relative h-full inline-flex items-center gap-1.5 text-[13.5px] font-semibold transition-colors",
                isOffersActive
                  ? "text-[#10264B]"
                  : "text-neutral-700 hover:text-[#10264B]",
              )}
            >
              <span>{navData?.offersLabel || "Offers"}</span>
              {navData?.hasLiveOffer && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5B817]" />
              )}
              {isOffersActive && (
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-t-full bg-[#F5B817]" />
              )}
            </Link>
          </div>
        </nav>
      </motion.header>

      {/* =====================================================================
          MOBILE SLIDE-DOWN DRAWER MENU (< lg)
      ===================================================================== */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-[#10264B]/40 backdrop-blur-xs lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute top-[116px] left-3 right-3 rounded-2xl bg-white border border-neutral-200 shadow-2xl p-5 overflow-hidden max-h-[80vh] overflow-y-auto"
            >
              <div className="space-y-1">
                <Link
                  href="/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-between py-2.5 px-3 rounded-xl text-sm font-bold text-[#10264B] hover:bg-[#F8FAFC]"
                >
                  <span>Home</span>
                </Link>

                {/* Kids Wear Expandable */}
                <div>
                  <div className="flex items-center justify-between rounded-xl hover:bg-[#F8FAFC]">
                    <Link
                      href="/kids"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex-1 py-2.5 px-3 text-sm font-bold text-[#10264B]"
                    >
                      Kids Wear
                    </Link>
                    {kidsCategories.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setMobileSubmenu(mobileSubmenu === "kids" ? null : "kids")
                        }
                        aria-label="Toggle Kids Wear Categories"
                        className="p-2.5 text-neutral-500"
                      >
                        <svg
                          className={cn(
                            "w-4 h-4 transition-transform",
                            mobileSubmenu === "kids" && "rotate-180",
                          )}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {mobileSubmenu === "kids" && kidsCategories.length > 0 && (
                    <div className="pl-5 pr-2 pb-2 space-y-1">
                      {kidsCategories.map((cat) => (
                        <Link
                          key={cat.slug}
                          href={`/category/${cat.slug}`}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="block py-1.5 px-3 rounded-lg text-xs font-medium text-neutral-600 hover:text-[#10264B] hover:bg-[#F8FAFC]"
                        >
                          {cat.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {/* Men's Wear Expandable */}
                <div>
                  <div className="flex items-center justify-between rounded-xl hover:bg-[#F8FAFC]">
                    <Link
                      href="/men"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex-1 py-2.5 px-3 text-sm font-bold text-[#10264B]"
                    >
                      Men&apos;s Wear
                    </Link>
                    {menCategories.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setMobileSubmenu(mobileSubmenu === "men" ? null : "men")
                        }
                        aria-label="Toggle Men's Wear Categories"
                        className="p-2.5 text-neutral-500"
                      >
                        <svg
                          className={cn(
                            "w-4 h-4 transition-transform",
                            mobileSubmenu === "men" && "rotate-180",
                          )}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {mobileSubmenu === "men" && menCategories.length > 0 && (
                    <div className="pl-5 pr-2 pb-2 space-y-1">
                      {menCategories.map((cat) => (
                        <Link
                          key={cat.slug}
                          href={`/category/${cat.slug}`}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="block py-1.5 px-3 rounded-lg text-xs font-medium text-neutral-600 hover:text-[#10264B] hover:bg-[#F8FAFC]"
                        >
                          {cat.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <Link
                  href="/search?sort=newest"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block py-2.5 px-3 rounded-xl text-sm font-bold text-[#10264B] hover:bg-[#F8FAFC]"
                >
                  New Arrivals
                </Link>

                <Link
                  href={bestSellersHref}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block py-2.5 px-3 rounded-xl text-sm font-bold text-[#10264B] hover:bg-[#F8FAFC]"
                >
                  Best Sellers
                </Link>

                <Link
                  href={offersHref}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-2 py-2.5 px-3 rounded-xl text-sm font-bold text-[#10264B] hover:bg-[#F8FAFC]"
                >
                  <span>{navData?.offersLabel || "Offers"}</span>
                  {navData?.hasLiveOffer && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F5B817] text-[10px] font-extrabold text-[#10264B] uppercase">
                      Live
                    </span>
                  )}
                </Link>

                <div className="my-2 border-t border-neutral-100" />

                <Link
                  href="/wishlist"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-between py-2.5 px-3 rounded-xl text-sm font-semibold text-[#10264B] hover:bg-[#F8FAFC]"
                >
                  <span>My Wishlist</span>
                  {wishlistCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F5B817] text-[10px] font-extrabold text-[#10264B]">
                      {wishlistCount}
                    </span>
                  )}
                </Link>

                <Link
                  href="/account"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block py-2.5 px-3 rounded-xl text-sm font-semibold text-[#10264B] hover:bg-[#F8FAFC]"
                >
                  My Account &amp; Orders
                </Link>

                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="inline-flex items-center gap-2 mt-2 mx-3 px-3 py-1.5 rounded-lg bg-[#F5B817]/20 text-[#10264B] text-xs font-bold uppercase tracking-wider"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#10264B] animate-pulse" />
                    <span>Admin Console</span>
                  </Link>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default StoreHeader;
