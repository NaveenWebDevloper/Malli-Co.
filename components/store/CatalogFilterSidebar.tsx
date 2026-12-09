"use client";

import React, { useState } from "react";
import { isLightColor, parseColorComponents } from "@/lib/colors";

export interface FacetCountItem {
  name: string;
  slug: string;
  count: number;
}

export interface SizeFacetItem {
  name: string;
  count: number;
}

export interface ColorFacetItem {
  name: string;
  hex: string;
  count: number;
}

export interface PriceRangeOption {
  id: string;
  label: string;
  minRupees?: string;
  maxRupees?: string;
}

export const PRICE_RANGE_OPTIONS: PriceRangeOption[] = [
  { id: "under-999", label: "Under ₹999", minRupees: "", maxRupees: "999" },
  { id: "1000-1999", label: "₹1,000 – ₹1,999", minRupees: "1000", maxRupees: "1999" },
  { id: "2000-2999", label: "₹2,000 – ₹2,999", minRupees: "2000", maxRupees: "2999" },
  { id: "3000-plus", label: "₹3,000+", minRupees: "3000", maxRupees: "" },
];

export interface CatalogFilterSidebarProps {
  categories: FacetCountItem[];
  selectedCategories: string[];
  onToggleCategory: (slug: string) => void;

  sizes: SizeFacetItem[];
  selectedSizes: string[];
  onToggleSize: (size: string) => void;

  colors: ColorFacetItem[];
  selectedColors: string[];
  onToggleColor: (colorName: string) => void;

  brands: FacetCountItem[];
  selectedBrands: string[];
  onToggleBrand: (slug: string) => void;

  selectedMinPrice?: string;
  selectedMaxPrice?: string;
  onSelectPriceRange?: (minRupees: string, maxRupees: string) => void;

  hasActiveFilters: boolean;
  onClearAll: () => void;
  showCategoryFilter?: boolean;
}

interface FilterAccordionProps {
  title: string;
  activeCount?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

function FilterAccordion({
  title,
  activeCount = 0,
  defaultOpen = true,
  children,
}: FilterAccordionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="py-3.5 border-t border-neutral-200/80">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between text-left group cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <span className="text-[13px] font-bold text-[#10264B] group-hover:text-[#1C3E6D] transition-colors">
            {title}
          </span>
          {activeCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#F5B817] text-[#10264B] text-[10px] font-extrabold leading-none">
              {activeCount}
            </span>
          )}
        </span>
        <svg
          className={`w-4 h-4 text-[#10264B] transition-transform duration-200 ${
            isOpen ? "rotate-180" : "rotate-0"
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && <div className="mt-3">{children}</div>}
    </div>
  );
}

interface CheckboxRowProps {
  checked: boolean;
  label: string;
  count?: number;
  onClick: () => void;
}

function CheckboxRow({ checked, label, count, onClick }: CheckboxRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between gap-2 text-left group cursor-pointer py-1"
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <span
          className={`w-4 h-4 rounded-[4px] flex items-center justify-center flex-shrink-0 border transition-colors ${
            checked
              ? "bg-[#10264B] border-[#10264B] text-white"
              : "bg-white border-neutral-300 group-hover:border-[#10264B]"
          }`}
        >
          {checked && (
            <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
        </span>

        <span
          className={`text-xs truncate transition-colors ${
            checked
              ? "font-bold text-[#10264B]"
              : "font-medium text-neutral-700 group-hover:text-[#10264B]"
          }`}
        >
          {label}
        </span>
      </span>

      {typeof count === "number" && count > 0 && (
        <span className="text-[11px] text-neutral-400 font-medium shrink-0">
          {count}
        </span>
      )}
    </button>
  );
}

const INITIAL_CATEGORIES_LIMIT = 6;
const INITIAL_SIZES_LIMIT = 10;
const INITIAL_COLORS_LIMIT = 8;
const INITIAL_BRANDS_LIMIT = 6;

export function CatalogFilterSidebar({
  categories,
  selectedCategories,
  onToggleCategory,
  sizes,
  selectedSizes,
  onToggleSize,
  colors,
  selectedColors,
  onToggleColor,
  brands,
  selectedBrands,
  onToggleBrand,
  selectedMinPrice = "",
  selectedMaxPrice = "",
  onSelectPriceRange,
  hasActiveFilters,
  onClearAll,
  showCategoryFilter = true,
}: CatalogFilterSidebarProps) {
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllSizes, setShowAllSizes] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);

  // Keep selected items always visible even when collapsed to initial limit
  const visibleCategories = showAllCategories
    ? categories
    : categories.filter(
        (cat, idx) => idx < INITIAL_CATEGORIES_LIMIT || selectedCategories.includes(cat.slug),
      );

  const visibleSizes = showAllSizes
    ? sizes
    : sizes.filter(
        (sz, idx) => idx < INITIAL_SIZES_LIMIT || selectedSizes.includes(sz.name),
      );

  const visibleColors = showAllColors
    ? colors
    : colors.filter(
        (col, idx) => idx < INITIAL_COLORS_LIMIT || selectedColors.includes(col.name),
      );

  const visibleBrands = showAllBrands
    ? brands
    : brands.filter(
        (b, idx) => idx < INITIAL_BRANDS_LIMIT || selectedBrands.includes(b.slug),
      );

  const hasPriceFilter = Boolean(selectedMinPrice || selectedMaxPrice);

  return (
    <div className="font-sans">
      {/* Header Row: Filters + Clear All */}
      <div className="flex items-center justify-between pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-extrabold text-[#10264B] tracking-tight">
            Filters
          </h2>
        </div>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-bold text-[#10264B] underline underline-offset-2 hover:text-[#1C3E6D] cursor-pointer"
          >
            Clear All
          </button>
        ) : (
          <span className="text-xs font-medium text-neutral-400">Clear All</span>
        )}
      </div>

      {/* Category Accordion */}
      {showCategoryFilter && categories.length > 0 && (
        <FilterAccordion
          title="Category"
          activeCount={selectedCategories.length}
          defaultOpen={true}
        >
          <div className="space-y-1">
            {visibleCategories.map((cat) => (
              <CheckboxRow
                key={cat.slug}
                checked={selectedCategories.includes(cat.slug)}
                label={cat.name}
                count={cat.count}
                onClick={() => onToggleCategory(cat.slug)}
              />
            ))}
          </div>
          {categories.length > visibleCategories.length && !showAllCategories && (
            <button
              type="button"
              onClick={() => setShowAllCategories(true)}
              className="mt-2 text-[11px] font-bold text-[#10264B] hover:underline cursor-pointer"
            >
              + Show {categories.length - visibleCategories.length} more categories
            </button>
          )}
          {showAllCategories && categories.length > INITIAL_CATEGORIES_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllCategories(false)}
              className="mt-2 text-[11px] font-semibold text-neutral-500 hover:text-[#10264B] cursor-pointer"
            >
              Show less
            </button>
          )}
        </FilterAccordion>
      )}

      {/* Size Accordion: Compact Clickable Pill Chips (Eliminates vertical scroll wall) */}
      {sizes.length > 0 && (
        <FilterAccordion
          title="Size"
          activeCount={selectedSizes.length}
          defaultOpen={true}
        >
          <div className="flex flex-wrap gap-1.5">
            {visibleSizes.map((sz) => {
              const isSelected = selectedSizes.includes(sz.name);
              return (
                <button
                  key={sz.name}
                  type="button"
                  onClick={() => onToggleSize(sz.name)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#10264B] text-white border-[#10264B] shadow-2xs"
                      : "bg-[#F8FAFC] text-[#10264B] border-neutral-200 hover:border-[#10264B] hover:bg-white"
                  }`}
                >
                  <span>{sz.name}</span>
                  {sz.count > 0 && (
                    <span
                      className={`text-[10px] ${
                        isSelected ? "text-white/75" : "text-neutral-400"
                      }`}
                    >
                      ({sz.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {sizes.length > visibleSizes.length && !showAllSizes && (
            <button
              type="button"
              onClick={() => setShowAllSizes(true)}
              className="mt-2.5 text-[11px] font-bold text-[#10264B] hover:underline cursor-pointer"
            >
              + Show all {sizes.length} sizes
            </button>
          )}
          {showAllSizes && sizes.length > INITIAL_SIZES_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllSizes(false)}
              className="mt-2.5 text-[11px] font-semibold text-neutral-500 hover:text-[#10264B] cursor-pointer"
            >
              Show fewer sizes
            </button>
          )}
        </FilterAccordion>
      )}

      {/* Color Accordion: Compact Wrapping Swatch Pills */}
      {colors.length > 0 && (
        <FilterAccordion
          title="Color"
          activeCount={selectedColors.length}
          defaultOpen={true}
        >
          <div className="flex flex-wrap gap-1.5">
            {visibleColors.map((col) => {
              const isSelected = selectedColors.includes(col.name);
              const comps = parseColorComponents(col.name);
              const swatchBg =
                comps.length > 1
                  ? `linear-gradient(135deg, ${comps[0]} 50%, ${comps[1]} 50%)`
                  : comps[0] || col.hex;
              const isLight = isLightColor(comps[0] || col.hex);
              const cleanLabel = col.name.replace(/\.+$/, "");
              return (
                <button
                  key={col.name}
                  type="button"
                  onClick={() => onToggleColor(col.name)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-all cursor-pointer max-w-full ${
                    isSelected
                      ? "bg-[#10264B] text-white border-[#10264B] shadow-2xs"
                      : "bg-[#F8FAFC] text-neutral-700 border-neutral-200 hover:border-[#10264B] hover:bg-white"
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                      isSelected
                        ? "ring-1 ring-white/70"
                        : isLight
                        ? "border border-neutral-400/80"
                        : "border border-black/15"
                    }`}
                    style={{ background: swatchBg }}
                  />
                  <span className="truncate max-w-[140px]">{cleanLabel}</span>
                  {col.count > 0 && (
                    <span
                      className={`text-[10px] shrink-0 ${
                        isSelected ? "text-white/75" : "text-neutral-400"
                      }`}
                    >
                      ({col.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {colors.length > visibleColors.length && !showAllColors && (
            <button
              type="button"
              onClick={() => setShowAllColors(true)}
              className="mt-2.5 text-[11px] font-bold text-[#10264B] hover:underline cursor-pointer"
            >
              + Show all {colors.length} colors
            </button>
          )}
          {showAllColors && colors.length > INITIAL_COLORS_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAllColors(false)}
              className="mt-2.5 text-[11px] font-semibold text-neutral-500 hover:text-[#10264B] cursor-pointer"
            >
              Show fewer colors
            </button>
          )}
        </FilterAccordion>
      )}

      {/* Brand Accordion */}
      {brands.length > 0 && (
        <FilterAccordion
          title="Brand"
          activeCount={selectedBrands.length}
          defaultOpen={selectedBrands.length > 0}
        >
          <div className="space-y-1">
            {visibleBrands.map((b) => (
              <CheckboxRow
                key={b.slug}
                checked={selectedBrands.includes(b.slug)}
                label={b.name}
                count={b.count}
                onClick={() => onToggleBrand(b.slug)}
              />
            ))}
          </div>
          {brands.length > visibleBrands.length && !showAllBrands && (
            <button
              type="button"
              onClick={() => setShowAllBrands(true)}
              className="mt-2 text-[11px] font-bold text-[#10264B] hover:underline cursor-pointer"
            >
              + Show {brands.length - visibleBrands.length} more brands
            </button>
          )}
        </FilterAccordion>
      )}

      {/* Price Range Accordion: Compact 2-Column Pills */}
      {onSelectPriceRange && (
        <FilterAccordion
          title="Price"
          activeCount={hasPriceFilter ? 1 : 0}
          defaultOpen={true}
        >
          <div className="grid grid-cols-2 gap-1.5">
            {PRICE_RANGE_OPTIONS.map((opt) => {
              const isSelected =
                selectedMinPrice === (opt.minRupees || "") &&
                selectedMaxPrice === (opt.maxRupees || "");
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (isSelected) {
                      onSelectPriceRange("", "");
                    } else {
                      onSelectPriceRange(opt.minRupees || "", opt.maxRupees || "");
                    }
                  }}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold text-center transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#10264B] text-white border-[#10264B] shadow-2xs"
                      : "bg-[#F8FAFC] text-[#10264B] border-neutral-200 hover:border-[#10264B] hover:bg-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </FilterAccordion>
      )}
    </div>
  );
}
