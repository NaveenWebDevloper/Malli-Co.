"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { ProductCard } from "./ProductCard";
import { CatalogFilterSidebar } from "./CatalogFilterSidebar";
import type { CatalogResult } from "@/lib/catalog";
import { getColorHex } from "@/lib/colors";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface ProductCatalogViewProps {
  initialResult: CatalogResult;
  title: string;
  subtitle?: string;
  genderFilter?: "MEN" | "KIDS" | "UNISEX";
  breadcrumbs?: BreadcrumbItem[];
  showCategoryFilter?: boolean;
  wide?: boolean;
}

export function ProductCatalogView({
  initialResult,
  title,
  subtitle,
  breadcrumbs,
  showCategoryFilter = true,
  wide = false,
}: ProductCatalogViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Active query state from URL
  const selectedCategories = searchParams.getAll("category");
  const selectedSizes = searchParams.getAll("size");
  const selectedColors = searchParams.getAll("color");
  const selectedBrands = searchParams.getAll("brand");
  const currentSort = searchParams.get("sort") || "newest";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";

  const updateFilters = (key: string, value: string, isMulti: boolean = false) => {
    const params = new URLSearchParams(searchParams.toString());

    if (isMulti) {
      const currentValues = params.getAll(key);
      params.delete(key);
      if (currentValues.includes(value)) {
        currentValues.filter((v) => v !== value).forEach((v) => params.append(key, v));
      } else {
        [...currentValues, value].forEach((v) => params.append(key, v));
      }
    } else {
      if (value === "" || value === params.get(key)) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }

    params.delete("page");
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const updatePriceRange = (minRupees: string, maxRupees: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (minRupees) params.set("minPrice", minRupees);
    else params.delete("minPrice");

    if (maxRupees) params.set("maxPrice", maxRupees);
    else params.delete("maxPrice");

    params.delete("page");
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const goToPage = (targetPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (targetPage <= 1) {
      params.delete("page");
    } else {
      params.set("page", String(targetPage));
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: true });
  };

  const clearAllFilters = () => {
    router.push(pathname, { scroll: false });
  };

  const hasActiveFilters =
    selectedCategories.length > 0 ||
    selectedSizes.length > 0 ||
    selectedColors.length > 0 ||
    selectedBrands.length > 0 ||
    Boolean(minPrice) ||
    Boolean(maxPrice);

  const activeFilterCount =
    selectedCategories.length +
    selectedSizes.length +
    selectedColors.length +
    selectedBrands.length +
    (minPrice || maxPrice ? 1 : 0);

  const sizeItems =
    initialResult.filterFacets.sizeCounts ||
    initialResult.filterFacets.sizes.map((s) => ({ name: s, count: 0 }));

  const colorItems =
    initialResult.filterFacets.colorCounts ||
    initialResult.filterFacets.colors.map((c) => ({
      name: c,
      hex: getColorHex(c),
      count: 0,
    }));

  const defaultBreadcrumbs: BreadcrumbItem[] = breadcrumbs || [
    { label: "Home", href: "/" },
    { label: title },
  ];

  const filterSidebarProps = {
    categories: initialResult.filterFacets.categories,
    selectedCategories,
    onToggleCategory: (slug: string) => updateFilters("category", slug, true),
    sizes: sizeItems,
    selectedSizes,
    onToggleSize: (sz: string) => updateFilters("size", sz, true),
    colors: colorItems,
    selectedColors,
    onToggleColor: (col: string) => updateFilters("color", col, true),
    brands: initialResult.filterFacets.brands,
    selectedBrands,
    onToggleBrand: (b: string) => updateFilters("brand", b, true),
    selectedMinPrice: minPrice,
    selectedMaxPrice: maxPrice,
    onSelectPriceRange: updatePriceRange,
    hasActiveFilters,
    onClearAll: clearAllFilters,
    showCategoryFilter,
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#10264B] font-sans">
      <div
        className={`${
          wide
            ? "w-full px-4 sm:px-6 lg:px-8"
            : "w-full px-4 sm:px-6 lg:px-8"
        } mx-auto py-5 sm:py-8`}
      >
        {/* Breadcrumb Bar (Directly below top bar) */}
        <nav aria-label="Breadcrumb" className="mb-5 flex items-center flex-wrap gap-1.5 text-xs text-neutral-500 font-medium">
          {defaultBreadcrumbs.map((crumb, idx) => {
            const isLast = idx === defaultBreadcrumbs.length - 1;
            return (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                {crumb.href && !isLast ? (
                  <Link href={crumb.href} className="hover:text-[#10264B] transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={isLast ? "text-[#10264B] font-semibold" : ""}>
                    {crumb.label}
                  </span>
                )}
                {!isLast && <span className="text-neutral-400">&gt;</span>}
              </span>
            );
          })}
        </nav>

        {/* Main 2-Column PLP Layout: Wider Filter Panel + Right Listing Area */}
        <div className="flex flex-col md:flex-row items-start gap-6 lg:gap-7">
          {/* Left Desktop Filter Card */}
          <aside
            data-lenis-prevent
            className="hidden md:block w-72 lg:w-[340px] xl:w-[370px] flex-shrink-0 rounded-2xl bg-white border border-neutral-200/80 p-5 sm:p-6 shadow-[0_2px_10px_rgba(16,38,75,0.03)] sticky top-[130px] max-h-[calc(100vh-146px)] overflow-y-auto overscroll-contain no-scrollbar"
          >
            <CatalogFilterSidebar {...filterSidebarProps} />
          </aside>

          {/* Right Listing Content */}
          <main className="flex-1 min-w-0 w-full">
            {/* Title + Count & Sort Header Row */}
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#10264B] tracking-tight flex flex-wrap items-baseline gap-2">
                  <span>{title}</span>
                  <span className="text-xs sm:text-sm font-medium text-neutral-500">
                    ({initialResult.totalCount}{" "}
                    {initialResult.totalCount === 1 ? "Product" : "Products"})
                  </span>
                </h1>
                {subtitle && (
                  <p className="text-xs text-neutral-500 mt-1 max-w-2xl leading-relaxed">
                    {subtitle}
                  </p>
                )}
              </div>

              {/* Mobile Filter Trigger & Sort By Selector */}
              <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(true)}
                  className="md:hidden inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-neutral-200 text-[#10264B] shadow-2xs cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#F5B817] text-[#10264B] font-extrabold leading-none">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                <div className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 shadow-2xs">
                  <label htmlFor="catalog-sort" className="text-xs text-neutral-500 font-medium whitespace-nowrap">
                    Sort By:
                  </label>
                  <select
                    id="catalog-sort"
                    value={currentSort}
                    onChange={(e) => updateFilters("sort", e.target.value)}
                    className="bg-transparent text-xs font-bold text-[#10264B] focus:outline-none cursor-pointer pr-1"
                  >
                    <option value="newest">Newest Arrivals</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Active Filter Chips */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2 mb-5 text-xs">
                {selectedCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => updateFilters("category", cat, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10264B] text-white text-[11px] font-semibold cursor-pointer hover:bg-[#1C3E6D] transition-colors"
                  >
                    <span>Category: {cat}</span>
                    <span>✕</span>
                  </button>
                ))}
                {selectedSizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => updateFilters("size", sz, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10264B] text-white text-[11px] font-semibold cursor-pointer hover:bg-[#1C3E6D] transition-colors"
                  >
                    <span>Size: {sz}</span>
                    <span>✕</span>
                  </button>
                ))}
                {selectedColors.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => updateFilters("color", col, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10264B] text-white text-[11px] font-semibold cursor-pointer hover:bg-[#1C3E6D] transition-colors"
                  >
                    <span>Color: {col}</span>
                    <span>✕</span>
                  </button>
                ))}
                {selectedBrands.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => updateFilters("brand", b, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10264B] text-white text-[11px] font-semibold cursor-pointer hover:bg-[#1C3E6D] transition-colors"
                  >
                    <span>Brand: {b}</span>
                    <span>✕</span>
                  </button>
                ))}
                {(minPrice || maxPrice) && (
                  <button
                    type="button"
                    onClick={() => updatePriceRange("", "")}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10264B] text-white text-[11px] font-semibold cursor-pointer hover:bg-[#1C3E6D] transition-colors"
                  >
                    <span>
                      Price: {minPrice ? `₹${minPrice}` : "₹0"} –{" "}
                      {maxPrice ? `₹${maxPrice}` : "Any"}
                    </span>
                    <span>✕</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-[11px] font-bold text-[#10264B] underline underline-offset-2 ml-1 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            )}

            {/* Product Grid (4 Columns on XL Desktop matching reference) */}
            {initialResult.products.length === 0 ? (
              <div className="py-16 text-center rounded-2xl bg-white border border-neutral-200/80 p-8 space-y-4 shadow-xs">
                <div className="w-12 h-12 mx-auto rounded-full bg-neutral-100 flex items-center justify-center text-xl">
                  🛍️
                </div>
                <h3 className="text-lg font-bold text-[#10264B]">
                  No matching garments found
                </h3>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto leading-relaxed">
                  We couldn&apos;t find any products matching your selected filters. Try clearing or adjusting your selections.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-6 py-2.5 rounded-xl bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-xs font-bold tracking-wide transition cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
                {initialResult.products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
            )}

            {/* Pagination Bar */}
            {initialResult.totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={initialResult.page <= 1}
                  onClick={() => goToPage(initialResult.page - 1)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-[#10264B] hover:border-[#10264B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  Previous
                </button>

                {Array.from({ length: initialResult.totalPages }).map((_, idx) => {
                  const pageNum = idx + 1;
                  const isCurrent = pageNum === initialResult.page;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => goToPage(pageNum)}
                      className={`w-9 h-9 rounded-xl text-xs font-bold transition cursor-pointer ${
                        isCurrent
                          ? "bg-[#10264B] text-white shadow-xs"
                          : "bg-white border border-neutral-200 text-[#10264B] hover:border-[#10264B]"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={initialResult.page >= initialResult.totalPages}
                  onClick={() => goToPage(initialResult.page + 1)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-[#10264B] hover:border-[#10264B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  Next
                </button>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      {isMobileFilterOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-[#10264B]/40 backdrop-blur-xs"
            onClick={() => setIsMobileFilterOpen(false)}
          />
          <div
            data-lenis-prevent
            className="fixed inset-y-0 right-0 max-w-sm w-full bg-white shadow-2xl p-5 flex flex-col justify-between z-10 overflow-y-auto no-scrollbar"
          >
            <div>
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-neutral-200">
                <h3 className="font-extrabold text-sm text-[#10264B]">
                  Refine Catalogue
                </h3>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 hover:text-[#10264B] text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <CatalogFilterSidebar {...filterSidebarProps} />
            </div>

            <div className="pt-4 mt-4 border-t border-neutral-200 flex gap-2.5 sticky bottom-0 bg-white">
              <button
                type="button"
                onClick={clearAllFilters}
                className="flex-1 py-2.5 border border-neutral-300 text-xs font-bold rounded-xl text-[#10264B] hover:bg-neutral-50 cursor-pointer"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                className="flex-1 py-2.5 bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-xs font-bold rounded-xl cursor-pointer shadow-xs"
              >
                Show ({initialResult.totalCount})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
