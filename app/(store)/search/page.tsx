import type { Metadata } from "next";
import { getCatalogProducts } from "@/lib/catalog";
import { ProductCatalogView } from "@/components/store/ProductCatalogView";

export const dynamic = "force-dynamic";

interface SearchPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string | string[];
    size?: string | string[];
    color?: string | string[];
    brand?: string | string[];
    sort?: "newest" | "price-asc" | "price-desc";
    minPrice?: string;
    maxPrice?: string;
    page?: string;
  }>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const params = await searchParams;
  const query = params.q?.trim();

  return {
    title: query
      ? `Search: "${query}" | Malli & Co.`
      : params.sort === "newest"
      ? "New Arrivals | Malli & Co."
      : "Shop All Apparel | Malli & Co.",
    description: query
      ? `Browse matching shirts, t-shirts, trousers, and kids' apparel for "${query}" at Malli & Co.`
      : "Explore the complete Malli & Co. collection of premium menswear and kids' wear.",
  };
}

export default async function SearchCatalogPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const toArray = (val?: string | string[]) =>
    Array.isArray(val) ? val : val ? [val] : [];

  const query = params.q?.trim() || undefined;
  const categories = toArray(params.category);
  const sizes = toArray(params.size);
  const colors = toArray(params.color);
  const brands = toArray(params.brand);

  const catalogResult = await getCatalogProducts({
    search: query,
    categorySlugs: categories,
    sizes,
    colors,
    brandSlugs: brands,
    sortBy: params.sort || "newest",
    minPricePaise: params.minPrice ? parseInt(params.minPrice, 10) * 100 : undefined,
    maxPricePaise: params.maxPrice ? parseInt(params.maxPrice, 10) * 100 : undefined,
    page: params.page ? parseInt(params.page, 10) : 1,
  });

  const isNewest = !query && params.sort === "newest";
  const pageTitle = query
    ? `Search Results for "${query}"`
    : isNewest
    ? "New Arrivals"
    : "All Apparel";

  const pageSubtitle = query
    ? `Showing matching styles across men's and kids' wear for "${query}".`
    : "Discover our latest men's shirts, t-shirts, trousers, and joyful kids' wear.";

  return (
    <ProductCatalogView
      initialResult={catalogResult}
      title={pageTitle}
      subtitle={pageSubtitle}
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: query ? `Search: ${query}` : isNewest ? "New Arrivals" : "Catalog" },
      ]}
    />
  );
}

