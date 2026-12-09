"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import type { ResolvedCollectionResult, CollectionProductItem } from "@/lib/collections";
import type { CatalogProductItem } from "@/lib/catalog";
import { ProductCard } from "./ProductCard";
import { CatalogFilterSidebar } from "./CatalogFilterSidebar";

interface CollectionViewProps {
  collection: ResolvedCollectionResult;
  otherCollections?: Array<{
    _id: string;
    title: string;
    subtitle?: string;
    slug: string;
    productCount: number;
    mode: string;
  }>;
}

type SortOption = "featured" | "price-asc" | "price-desc" | "name";

function toCatalogItem(item: CollectionProductItem): CatalogProductItem {
  return {
    _id: item._id,
    name: item.name,
    slug: item.slug,
    description: item.description,
    gender: item.gender,
    type: "VARIABLE",
    basePricePaise: item.pricing.basePrice,
    compareAtPricePaise: item.pricing.compareAtPrice,
    pricing: item.pricing,
    firstImage: item.firstImage,
    secondImage: item.secondImage,
    images: [item.firstImage, item.secondImage].filter(Boolean),
    brand: item.brand,
    category: item.category,
    colorSwatches: item.colorSwatches,
    availableSizes: item.availableSizes,
    availableColors: item.colorSwatches.map((c) => c.name),
    totalStock: item.totalStock,
    hasStock: item.hasStock,
  };
}

export function CollectionView({ collection, otherCollections = [] }: CollectionViewProps) {
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const toggleItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    value: string,
  ) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
  };

  const clearAllFilters = () => {
    setSelectedCategories([]);
    setSelectedSizes([]);
    setSelectedColors([]);
    setSelectedBrands([]);
    setMinPrice("");
    setMaxPrice("");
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

  // Derive real facet counts from collection products
  const facets = useMemo(() => {
    const catMap = new Map<string, { name: string; slug: string; count: number }>();
    const sizeMap = new Map<string, number>();
    const colorMap = new Map<string, { name: string; hex: string; count: number }>();
    const brandMap = new Map<string, { name: string; slug: string; count: number }>();

    for (const p of collection.products) {
      if (p.category) {
        const existing = catMap.get(p.category.slug);
        catMap.set(p.category.slug, {
          name: p.category.name,
          slug: p.category.slug,
          count: (existing?.count || 0) + 1,
        });
      }

      if (p.brand) {
        const existing = brandMap.get(p.brand.slug);
        brandMap.set(p.brand.slug, {
          name: p.brand.name,
          slug: p.brand.slug,
          count: (existing?.count || 0) + 1,
        });
      }

      for (const sz of p.availableSizes || []) {
        sizeMap.set(sz, (sizeMap.get(sz) || 0) + 1);
      }

      for (const sw of p.colorSwatches || []) {
        const existing = colorMap.get(sw.name);
        colorMap.set(sw.name, {
          name: sw.name,
          hex: sw.hex,
          count: (existing?.count || 0) + 1,
        });
      }
    }

    const sizeOrder = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];
    const sortedSizes = Array.from(sizeMap.entries())
      .sort(([a], [b]) => {
        const idxA = sizeOrder.indexOf(a.toUpperCase());
        const idxB = sizeOrder.indexOf(b.toUpperCase());
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.localeCompare(b, undefined, { numeric: true });
      })
      .map(([name, count]) => ({ name, count }));

    return {
      categories: Array.from(catMap.values()).sort((a, b) => b.count - a.count),
      sizes: sortedSizes,
      colors: Array.from(colorMap.values()).sort((a, b) => b.count - a.count),
      brands: Array.from(brandMap.values()).sort((a, b) => b.count - a.count),
    };
  }, [collection.products]);

  // Filter & sort products
  const filteredCatalogItems = useMemo(() => {
    const minPaise = minPrice ? parseInt(minPrice, 10) * 100 : undefined;
    const maxPaise = maxPrice ? parseInt(maxPrice, 10) * 100 : undefined;

    const list = collection.products.filter((p) => {
      if (selectedCategories.length > 0) {
        if (!p.category || !selectedCategories.includes(p.category.slug)) {
          return false;
        }
      }
      if (selectedBrands.length > 0) {
        if (!p.brand || !selectedBrands.includes(p.brand.slug)) {
          return false;
        }
      }
      if (selectedSizes.length > 0) {
        if (!p.availableSizes?.some((s) => selectedSizes.includes(s))) {
          return false;
        }
      }
      if (selectedColors.length > 0) {
        if (!p.colorSwatches?.some((c) => selectedColors.includes(c.name))) {
          return false;
        }
      }
      if (minPaise !== undefined && p.pricing.finalPrice < minPaise) {
        return false;
      }
      if (maxPaise !== undefined && p.pricing.finalPrice > maxPaise) {
        return false;
      }
      return true;
    });

    if (sortBy === "price-asc") {
      list.sort((a, b) => a.pricing.finalPrice - b.pricing.finalPrice);
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => b.pricing.finalPrice - a.pricing.finalPrice);
    } else if (sortBy === "name") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list.map(toCatalogItem);
  }, [
    collection.products,
    selectedCategories,
    selectedBrands,
    selectedSizes,
    selectedColors,
    minPrice,
    maxPrice,
    sortBy,
  ]);

  const filterSidebarProps = {
    categories: facets.categories,
    selectedCategories,
    onToggleCategory: (slug: string) => toggleItem(setSelectedCategories, slug),
    sizes: facets.sizes,
    selectedSizes,
    onToggleSize: (sz: string) => toggleItem(setSelectedSizes, sz),
    colors: facets.colors,
    selectedColors,
    onToggleColor: (col: string) => toggleItem(setSelectedColors, col),
    brands: facets.brands,
    selectedBrands,
    onToggleBrand: (b: string) => toggleItem(setSelectedBrands, b),
    selectedMinPrice: minPrice,
    selectedMaxPrice: maxPrice,
    onSelectPriceRange: (minR: string, maxR: string) => {
      setMinPrice(minR);
      setMaxPrice(maxR);
    },
    hasActiveFilters,
    onClearAll: clearAllFilters,
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#10264B] font-sans">
      <div className="w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
        {/* Breadcrumb Bar */}
        <nav aria-label="Breadcrumb" className="mb-5 flex items-center flex-wrap gap-1.5 text-xs text-neutral-500 font-medium">
          <Link href="/" className="hover:text-[#10264B] transition-colors">
            Home
          </Link>
          <span className="text-neutral-400">&gt;</span>
          <Link href="/collections" className="hover:text-[#10264B] transition-colors">
            Collections
          </Link>
          <span className="text-neutral-400">&gt;</span>
          <span className="text-[#10264B] font-semibold truncate max-w-[220px] sm:max-w-none">
            {collection.title}
          </span>
        </nav>

        {/* Main 2-Column PLP Layout */}
        <div className="flex flex-col md:flex-row items-start gap-6 lg:gap-7">
          {/* Left Desktop Filter Card */}
          <aside
            data-lenis-prevent
            className="hidden md:block w-72 lg:w-[340px] xl:w-[370px] flex-shrink-0 rounded-2xl bg-white border border-neutral-200/80 p-5 sm:p-6 shadow-[0_2px_10px_rgba(16,38,75,0.03)] sticky top-[130px] max-h-[calc(100vh-146px)] overflow-y-auto overscroll-contain no-scrollbar"
          >
            <CatalogFilterSidebar {...filterSidebarProps} />
          </aside>

          {/* Right Product Grid & Header */}
          <main className="flex-1 min-w-0 w-full">
            {/* Title + Count & Sort Row */}
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#10264B] tracking-tight flex flex-wrap items-baseline gap-2">
                  <span>{collection.title}</span>
                  <span className="text-xs sm:text-sm font-medium text-neutral-500">
                    ({filteredCatalogItems.length}{" "}
                    {filteredCatalogItems.length === 1 ? "Product" : "Products"})
                  </span>
                </h1>
                {(collection.subtitle || collection.description) && (
                  <p className="text-xs text-neutral-500 mt-1 max-w-2xl leading-relaxed">
                    {collection.subtitle || collection.description}
                  </p>
                )}
              </div>

              {/* Mobile Filter Trigger & Sort By Dropdown */}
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
                  <label htmlFor="collection-sort" className="text-xs text-neutral-500 font-medium whitespace-nowrap">
                    Sort By:
                  </label>
                  <select
                    id="collection-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="bg-transparent text-xs font-bold text-[#10264B] focus:outline-none cursor-pointer pr-1"
                  >
                    <option value="featured">Recommended</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="name">Alphabetical</option>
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
                    onClick={() => toggleItem(setSelectedCategories, cat)}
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
                    onClick={() => toggleItem(setSelectedSizes, sz)}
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
                    onClick={() => toggleItem(setSelectedColors, col)}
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
                    onClick={() => toggleItem(setSelectedBrands, b)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10264B] text-white text-[11px] font-semibold cursor-pointer hover:bg-[#1C3E6D] transition-colors"
                  >
                    <span>Brand: {b}</span>
                    <span>✕</span>
                  </button>
                ))}
                {(minPrice || maxPrice) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMinPrice("");
                      setMaxPrice("");
                    }}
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

            {/* 4-Column Product Grid */}
            {filteredCatalogItems.length === 0 ? (
              <div className="py-16 text-center rounded-2xl bg-white border border-neutral-200/80 p-8 space-y-4 shadow-xs">
                <div className="w-12 h-12 mx-auto rounded-full bg-neutral-100 flex items-center justify-center text-xl">
                  🛍️
                </div>
                <h3 className="text-lg font-bold text-[#10264B]">
                  No matching garments found
                </h3>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto leading-relaxed">
                  There are currently no items matching the selected filters in this collection.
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
                {filteredCatalogItems.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
            )}
          </main>
        </div>

        {/* Cross-Collection Navigation Footer */}
        {otherCollections.length > 0 && (
          <div className="mt-16 pt-10 border-t border-neutral-200/80">
            <div className="flex items-center justify-between mb-6">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#10264B] inline-flex items-center gap-2 mb-1">
                  <span className="w-4 h-[2px] bg-[#F5B817]" />
                  More Collections
                </span>
                <h3 className="text-lg sm:text-xl font-extrabold text-[#10264B]">
                  Explore Other Collections
                </h3>
              </div>
              <Link
                href="/collections"
                className="text-xs font-bold text-[#10264B] hover:underline hidden sm:inline"
              >
                View All Collections →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {otherCollections.map((col) => (
                <Link
                  key={col._id}
                  href={`/collections/${col.slug}`}
                  className="group p-5 rounded-2xl bg-white border border-neutral-200/80 hover:border-[#10264B]/30 hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#10264B] bg-[#F5B817]/20 px-2.5 py-0.5 rounded-full inline-block mb-2.5">
                      {col.productCount} {col.productCount === 1 ? "Product" : "Products"}
                    </span>
                    <h4 className="text-base font-extrabold text-[#10264B] group-hover:text-[#1C3E6D] transition-colors">
                      {col.title}
                    </h4>
                    {col.subtitle && (
                      <p className="text-xs text-neutral-500 mt-1">{col.subtitle}</p>
                    )}
                  </div>
                  <div className="pt-3 mt-4 border-t border-neutral-100 flex items-center justify-between text-xs font-bold text-[#10264B]">
                    <span>Explore Collection</span>
                    <span className="transform group-hover:translate-x-1 transition-transform">→</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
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
                  Refine Collection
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
                Show ({filteredCatalogItems.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CollectionView;
