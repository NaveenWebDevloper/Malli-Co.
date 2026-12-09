import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { connectDB } from "@/lib/db";
import { Collection } from "@/models/Collection";
import { resolveCollectionProducts } from "@/lib/collections";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Featured Collections | Malli & Co. Premium Apparel",
  description:
    "Explore menswear and kids' clothing collections crafted by Malli & Co.",
  openGraph: {
    title: "Featured Collections | Malli & Co.",
    description:
      "Explore menswear and kids' clothing collections crafted by Malli & Co.",
    url: "https://malliandco.com/collections",
  },
};

export default async function CollectionsDirectoryPage() {
  await connectDB();
  const rawCollections = await Collection.find({ active: true })
    .sort({ updatedAt: -1 })
    .lean();

  const collectionsWithPreview = await Promise.all(
    rawCollections.map(async (col) => {
      const resolved = await resolveCollectionProducts(col, { previewMax: 4 });
      return {
        _id: String(col._id),
        name: col.name,
        slug: col.slug,
        title: col.title,
        subtitle: col.subtitle,
        description: col.description,
        mode: col.mode,
        productCount: resolved.products.length,
        previewImages: resolved.products
          .map((p) => p.firstImage)
          .filter(Boolean)
          .slice(0, 4),
      };
    }),
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#10264B] font-sans">
      {/* Clean Breadcrumb & Header Bar */}
      <div className="border-b border-neutral-200/80 bg-white">
        <div className="w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8 sm:pt-8 sm:pb-10">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs text-neutral-500 font-medium">
            <Link href="/" className="hover:text-[#10264B] transition-colors">
              Home
            </Link>
            <span className="text-neutral-400">&gt;</span>
            <span className="text-[#10264B] font-semibold">Collections</span>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#10264B]">
                <span className="w-5 h-[2px] bg-[#F5B817]" aria-hidden="true" />
                <span>Curated Edits</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#10264B]">
                Featured Collections
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                Explore our seasonal edits, bestselling essentials, and crafted styles for men and kids.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                href="/men"
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:border-[#10264B] text-xs font-bold text-[#10264B] transition"
              >
                Shop Men&apos;s
              </Link>
              <Link
                href="/kids"
                className="px-4 py-2 rounded-xl bg-[#F5B817] hover:bg-[#E5A707] text-xs font-bold text-[#10264B] transition shadow-2xs"
              >
                Shop Kids&apos;
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Collections Grid */}
      <div className="w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {collectionsWithPreview.length === 0 ? (
          <div className="py-20 text-center bg-white rounded-2xl border border-neutral-200/80 p-8 max-w-md mx-auto shadow-xs">
            <span className="text-4xl block mb-3">🛍️</span>
            <h2 className="text-lg font-bold text-[#10264B]">
              Collections in preparation
            </h2>
            <p className="text-xs text-neutral-500 mt-1 mb-6">
              We are currently preparing new seasonal collections. Please check back shortly.
            </p>
            <Link
              href="/men"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-xs font-bold transition"
            >
              Explore Men&apos;s Collection
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {collectionsWithPreview.map((col) => (
              <Link
                key={col._id}
                href={`/collections/${col.slug}`}
                className="group flex flex-col justify-between rounded-2xl bg-white border border-neutral-200/80 overflow-hidden shadow-[0_2px_10px_rgba(16,38,75,0.03)] hover:border-[#10264B]/30 hover:shadow-[0_12px_28px_rgba(16,38,75,0.08)] transition-all duration-300"
              >
                <div>
                  {/* Image Collage Preview */}
                  <div className="relative aspect-[16/9] w-full bg-[#F4F5F7] overflow-hidden grid grid-cols-2 gap-0.5">
                    {col.previewImages.length > 0 ? (
                      col.previewImages.slice(0, 4).map((img, idx) => (
                        <div key={idx} className="relative w-full h-full overflow-hidden bg-neutral-100">
                          <Image
                            src={img}
                            alt=""
                            fill
                            className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                            sizes="(max-width: 768px) 50vw, 240px"
                          />
                        </div>
                      ))
                    ) : (
                      <div className="col-span-2 flex items-center justify-center text-xs text-neutral-400">
                        Malli &amp; Co.
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-[#10264B]/45 via-transparent to-transparent pointer-events-none" />
                    <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-[10px] font-bold uppercase tracking-wider text-[#10264B] shadow-xs">
                      {col.productCount} {col.productCount === 1 ? "Product" : "Products"}
                    </span>
                  </div>

                  {/* Body Text */}
                  <div className="p-5 sm:p-6 space-y-1.5">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-[0.16em] text-[#10264B] bg-[#F5B817]/20 px-2 py-0.5 rounded-md">
                      {col.mode === "MANUAL" ? "Special Edit" : "Trending Shelf"}
                    </span>
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#10264B] group-hover:text-[#1C3E6D] transition-colors leading-snug pt-1">
                      {col.title}
                    </h2>
                    {col.subtitle && (
                      <p className="text-xs text-neutral-600 font-medium">
                        {col.subtitle}
                      </p>
                    )}
                    {col.description && (
                      <p className="text-xs text-neutral-500 line-clamp-2 pt-0.5 leading-relaxed">
                        {col.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer Action */}
                <div className="px-5 sm:px-6 py-3.5 border-t border-neutral-100 flex items-center justify-between text-xs font-bold text-[#10264B] bg-neutral-50/40 group-hover:bg-[#F5B817]/10 transition-colors">
                  <span>View Collection</span>
                  <span className="transform group-hover:translate-x-1 transition-transform">→</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
