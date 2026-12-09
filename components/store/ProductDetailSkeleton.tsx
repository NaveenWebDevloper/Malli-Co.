import React from "react";

export function ProductDetailSkeleton() {
  return (
    <div
      className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 isolate bg-white font-sans"
      aria-busy="true"
      aria-label="Loading product details"
    >
      {/* Breadcrumb Skeleton */}
      <div className="flex items-center space-x-2 mb-8">
        <div className="h-3.5 w-12 rounded bg-neutral-200 animate-pulse" />
        <span className="text-neutral-300">/</span>
        <div className="h-3.5 w-20 rounded bg-neutral-200 animate-pulse" />
        <span className="text-neutral-300">/</span>
        <div className="h-3.5 w-36 rounded bg-neutral-200 animate-pulse" />
      </div>

      {/* Main Product Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Gallery Skeleton */}
        <div className="lg:col-span-6 xl:col-span-7 flex flex-col-reverse sm:flex-row gap-4">
          <div className="flex sm:flex-col gap-3 overflow-hidden">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-neutral-100 border border-neutral-200 overflow-hidden relative shrink-0"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-shimmer" />
              </div>
            ))}
          </div>

          <div className="flex-1 aspect-[4/5] rounded-2xl bg-neutral-100 border border-neutral-200 overflow-hidden relative shadow-sm">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-shimmer" />
          </div>
        </div>

        {/* Product Info Skeleton */}
        <div className="lg:col-span-6 xl:col-span-5 flex flex-col space-y-6 pt-2">
          <div className="space-y-3">
            <div className="h-4 w-28 rounded bg-neutral-200 animate-pulse" />
            <div className="h-9 sm:h-11 w-4/5 rounded-lg bg-neutral-200 animate-pulse" />
            <div className="h-7 w-40 rounded bg-neutral-200 animate-pulse mt-2" />
          </div>

          <div className="border-t border-b border-neutral-200 py-6 space-y-4">
            <div className="space-y-2">
              <div className="h-3.5 w-20 rounded bg-neutral-200 animate-pulse" />
              <div className="flex gap-2">
                <div className="w-10 h-10 rounded-xl bg-neutral-200 animate-pulse" />
                <div className="w-10 h-10 rounded-xl bg-neutral-200 animate-pulse" />
                <div className="w-10 h-10 rounded-xl bg-neutral-200 animate-pulse" />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="h-3.5 w-24 rounded bg-neutral-200 animate-pulse" />
              <div className="flex gap-2">
                {["S", "M", "L", "XL"].map((s) => (
                  <div
                    key={s}
                    className="w-12 h-11 rounded-lg bg-neutral-100 border border-neutral-200 animate-pulse"
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="h-12 w-full rounded-lg bg-[#F5B817]/40 animate-pulse" />
            <div className="h-12 w-full rounded-lg bg-[#10264B]/20 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProductDetailSkeleton;
