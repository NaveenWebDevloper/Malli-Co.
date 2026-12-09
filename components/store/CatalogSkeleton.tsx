import React from "react";

export interface CatalogSkeletonProps {
  title?: string;
}

export function CatalogSkeleton({ title = "Collection" }: CatalogSkeletonProps) {
  return (
    <div
      className="min-h-screen bg-[#F8FAFC] py-6 sm:py-8 isolate"
      aria-busy="true"
      aria-label={`Loading ${title}`}
    >
      <div className="w-full mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb Skeleton */}
        <div className="flex items-center space-x-2 mb-5">
          <div className="h-3.5 w-12 rounded bg-neutral-200 animate-pulse" />
          <span className="text-neutral-300">&gt;</span>
          <div className="h-3.5 w-28 rounded bg-neutral-200 animate-pulse" />
        </div>

        <div className="flex flex-col md:flex-row items-start gap-6 lg:gap-7">
          {/* Sidebar Skeleton */}
          <div className="hidden md:block w-72 lg:w-[340px] xl:w-[370px] flex-shrink-0 rounded-2xl bg-white border border-neutral-200/80 p-5 sm:p-6 space-y-5">
            <div className="flex justify-between">
              <div className="h-5 w-16 rounded bg-neutral-200 animate-pulse" />
              <div className="h-4 w-14 rounded bg-neutral-200 animate-pulse" />
            </div>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="pt-4 border-t border-neutral-100 space-y-2.5">
                <div className="h-4 w-24 rounded bg-neutral-200 animate-pulse" />
                <div className="h-3.5 w-36 rounded bg-neutral-100 animate-pulse" />
                <div className="h-3.5 w-32 rounded bg-neutral-100 animate-pulse" />
                <div className="h-3.5 w-28 rounded bg-neutral-100 animate-pulse" />
              </div>
            ))}
          </div>

          {/* Main Grid Skeleton */}
          <div className="flex-1 w-full">
            <div className="mb-5 flex items-center justify-between">
              <div className="h-7 w-56 rounded-lg bg-neutral-200 animate-pulse" />
              <div className="h-9 w-36 rounded-xl bg-white border border-neutral-200 animate-pulse" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-white border border-neutral-200/80 p-2 pb-4 space-y-3"
                >
                  <div className="relative aspect-[4/5] w-full rounded-xl bg-[#F4F5F7] overflow-hidden isolate">
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/60 to-transparent animate-shimmer" />
                  </div>
                  <div className="px-1 space-y-2">
                    <div className="h-4 w-5/6 rounded bg-neutral-200 animate-pulse" />
                    <div className="flex items-center space-x-2">
                      <div className="h-4 w-16 rounded bg-neutral-300/70 animate-pulse" />
                      <div className="h-3.5 w-12 rounded bg-neutral-100 animate-pulse" />
                      <div className="h-4 w-14 rounded-full bg-rose-100/70 animate-pulse" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CatalogSkeleton;
