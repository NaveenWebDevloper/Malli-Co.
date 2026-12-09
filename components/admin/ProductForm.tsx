"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import ProductImageUploader from "./ProductImageUploader";
import { ProductDeleteModal } from "./ProductDeleteModal";
import { getColorHex, isLightColor } from "@/lib/colors";
import {
  generateVariantsFromAttributes,
  parseCommaSeparatedAttributeValues,
  type AttributeOptionInput,
} from "../../lib/variant-utils";

interface BrandOption {
  _id: string;
  name: string;
}

interface CategoryOption {
  _id: string;
  name: string;
  gender: string;
}

interface VariantRow {
  _id?: string;
  sku: string;
  price: number; // in Rupees
  compareAtPrice?: number | null;
  stock: number;
  images: string[];
  options: Record<string, string>;
  isDefault: boolean;
  status: "ACTIVE" | "ARCHIVED";
}

interface ProductFormProps {
  initialData?: {
    _id?: string;
    name: string;
    slug: string;
    description: string;
    brandId: string | { _id: string };
    categoryId: string | { _id: string };
    gender: "MEN" | "KIDS";
    type: "SIMPLE" | "VARIABLE";
    basePrice: number; // in Rupees
    compareAtPrice?: number | null; // Optional MRP in Rupees
    status: "DRAFT" | "ACTIVE";
    images: string[];
    productAttributes?: Array<{ name: string; values: string[] }>;
    variants?: VariantRow[];
  };
  brands: BrandOption[];
  categories: CategoryOption[];
}

interface AttributeValueInputProps {
  values: string[];
  onChange: (newValues: string[]) => void;
  placeholder?: string;
  isColorAttribute?: boolean;
}

function AttributeValueInput({
  values,
  onChange,
  placeholder = "S, M, L, XL or 28, 30, 32, 34, 36",
  isColorAttribute = false,
}: AttributeValueInputProps) {
  const [rawText, setRawText] = useState(() => values.join(", "));
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // Sync rawText if parent values change externally (e.g. form reset or initial load)
  useEffect(() => {
    setRawText(values.join(", "));
  }, [values]);

  const commit = () => {
    const result = parseCommaSeparatedAttributeValues(rawText);
    onChange(result.values);
    setRawText(result.values.join(", "));
    if (result.hasDuplicates && result.errorMessage) {
      setDuplicateWarning(result.errorMessage);
    } else {
      setDuplicateWarning(null);
    }
  };

  const handleCustomColorChange = (index: number, newHex: string) => {
    const currentName = values[index];
    if (!currentName) return;
    const baseName = currentName.replace(/\s*\(#[0-9a-fA-F]{3,8}\)/, "").trim();
    const updatedName = `${baseName} (${newHex.toUpperCase()})`;
    const updatedValues = [...values];
    updatedValues[index] = updatedName;
    onChange(updatedValues);
    setRawText(updatedValues.join(", "));
  };

  return (
    <div className="w-full">
      <input
        type="text"
        value={rawText}
        onChange={(e) => {
          setRawText(e.target.value);
          if (duplicateWarning) {
            setDuplicateWarning(null);
          }
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
        placeholder={placeholder}
        className="mt-1 block w-full rounded border border-neutral-300 px-2.5 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-900"
      />
      {duplicateWarning && (
        <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
          ⚠️ {duplicateWarning}
        </p>
      )}

      {/* Live Color Swatches Preview for Color Attributes */}
      {isColorAttribute && values.length > 0 && (
        <div className="mt-2.5 rounded-lg border border-neutral-200/80 bg-neutral-50/80 p-2.5 dark:border-neutral-700/80 dark:bg-neutral-800/60">
          <div className="mb-2 flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 flex items-center gap-1.5">
              <span>🎨 Live Color Swatches ({values.length})</span>
            </span>
            <span className="text-[10px] text-neutral-400">
              Click dot to customize shade
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {values.map((colName, cIdx) => {
              const hex = getColorHex(colName);
              const isLight = isLightColor(hex);
              return (
                <div
                  key={`${colName}-${cIdx}`}
                  className="group relative inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 shadow-2xs transition-all hover:border-neutral-400 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                >
                  {/* Interactive Swatch with Color Picker */}
                  <label
                    className="relative flex h-4 w-4 cursor-pointer items-center justify-center flex-shrink-0"
                    title={`Click to customize ${colName} (${hex})`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full transition-transform group-hover:scale-110 ${
                        isLight
                          ? "border border-neutral-300 shadow-2xs"
                          : "border border-black/20 shadow-2xs"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                    <input
                      type="color"
                      value={hex.startsWith("#") && hex.length === 7 ? hex : "#111111"}
                      onChange={(e) => handleCustomColorChange(cIdx, e.target.value)}
                      className="absolute inset-0 h-4 w-4 cursor-pointer opacity-0"
                      title="Choose exact color hex"
                    />
                  </label>

                  <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                    {colName}
                  </span>
                  <span className="font-mono text-[10px] text-neutral-400">
                    {hex}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProductForm({
  initialData,
  brands,
  categories,
}: ProductFormProps) {
  const router = useRouter();
  const isEditing = Boolean(initialData?._id);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Form State
  const [name, setName] = useState(initialData?.name || "");
  const [slug, setSlug] = useState(initialData?.slug || "");
  const [description, setDescription] = useState(
    initialData?.description || "",
  );
  const [brandId, setBrandId] = useState(
    typeof initialData?.brandId === "object"
      ? initialData?.brandId?._id
      : initialData?.brandId || (brands[0]?._id ?? ""),
  );
  const [categoryId, setCategoryId] = useState(
    typeof initialData?.categoryId === "object"
      ? initialData?.categoryId?._id
      : initialData?.categoryId || (categories[0]?._id ?? ""),
  );
  const [gender, setGender] = useState<"MEN" | "KIDS">(
    initialData?.gender || "MEN",
  );
  const [productType, setProductType] = useState<"SIMPLE" | "VARIABLE">(
    initialData?.type || "SIMPLE",
  );
  const [basePrice, setBasePrice] = useState<number>(
    initialData?.basePrice ?? 1499,
  );
  const [compareAtPrice, setCompareAtPrice] = useState<number | null>(
    initialData?.compareAtPrice ?? initialData?.variants?.[0]?.compareAtPrice ?? null,
  );
  const [bulkDiscountPct, setBulkDiscountPct] = useState<string>("15");
  const [status, setStatus] = useState<"DRAFT" | "ACTIVE">(
    initialData?.status || "DRAFT",
  );
  const [images, setImages] = useState<string[]>(initialData?.images || []);

  // Simple Product Variant State
  const initialSimple = initialData?.variants?.[0];
  const [simpleSku, setSimpleSku] = useState(initialSimple?.sku || "");
  const [simpleStock, setSimpleStock] = useState<number>(
    initialSimple?.stock ?? 25,
  );
  const [simpleComparePrice, setSimpleComparePrice] = useState<number | null>(
    initialSimple?.compareAtPrice ?? null,
  );

  // Variable Product Attributes State
  const [attributes, setAttributes] = useState<AttributeOptionInput[]>(
    initialData?.productAttributes && initialData.productAttributes.length > 0
      ? initialData.productAttributes
      : [
          { name: "Size", values: ["S", "M", "L", "XL"] },
          { name: "Color", values: ["Navy Blue", "Olive Green", "Burgundy"] },
        ],
  );

  // Variable Variants Matrix Table
  const [variants, setVariants] = useState<VariantRow[]>(
    initialData?.variants || [],
  );

  // Color-specific image gallery mapping (hydrated from existing variant images on edit)
  const [colorImages, setColorImages] = useState<Record<string, string[]>>(() => {
    const initialMap: Record<string, string[]> = {};
    const vs = initialData?.variants || [];
    const prodImgs = initialData?.images || [];
    if (vs.length === 0) return initialMap;

    const firstImgsByColor = new Map<string, string[]>();
    for (const v of vs) {
      const c = (v.options?.Color || v.options?.color || "").trim();
      if (!c || firstImgsByColor.has(c)) continue;
      if (v.images && v.images.length > 0) {
        firstImgsByColor.set(c, v.images);
      }
    }

    const signatures = new Set(
      Array.from(firstImgsByColor.values()).map((arr) => arr.join("|")),
    );
    const hasDistinctMappings =
      signatures.size > 1 ||
      (firstImgsByColor.size === 1 &&
        Array.from(firstImgsByColor.values())[0].join("|") !== prodImgs.join("|"));

    if (hasDistinctMappings) {
      for (const [c, imgs] of firstImgsByColor.entries()) {
        initialMap[c] = imgs;
      }
    }
    return initialMap;
  });

  // Keep variant rows synced live whenever color-to-photo assignments change
  const handleColorImagesChange = (nextMap: Record<string, string[]>) => {
    setColorImages(nextMap);
    setVariants((prev) =>
      prev.map((row) => {
        const c = (row.options?.Color || row.options?.color || "").trim();
        if (!c) return row;
        const mapped = nextMap[c];
        if (mapped && mapped.length > 0) {
          return { ...row, images: mapped };
        }
        return row;
      }),
    );
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Auto-generate slug from name
  const handleAutoSlug = () => {
    const generated = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-");
    setSlug(generated);

    if (productType === "SIMPLE" && !simpleSku) {
      const skuPrefix = generated
        .split("-")
        .slice(0, 2)
        .map((w) => w.slice(0, 3).toUpperCase())
        .join("");
      setSimpleSku(`MC-${skuPrefix}-STD`);
    }
  };

  // Extract all available colors from attributes
  const colorAttr = attributes.find(
    (a) =>
      a.name.toLowerCase() === "color" || a.name.toLowerCase() === "colour",
  );
  const availableColors = colorAttr ? colorAttr.values : [];

  // Generate Cartesian Variants
  const handleGenerateVariants = () => {
    if (!slug) {
      setErrorMessage(
        "Please enter or auto-generate a product slug before generating variants.",
      );
      return;
    }

    const blueprints = generateVariantsFromAttributes({
      productSlug: slug,
      attributes,
      defaultPricePaise: Math.round(basePrice * 100),
      defaultCompareAtPricePaise:
        compareAtPrice || simpleComparePrice
          ? Math.round((compareAtPrice || simpleComparePrice || 0) * 100)
          : undefined,
      defaultStock: 20,
      colorImages,
    });

    const generatedRows: VariantRow[] = blueprints.map((b, idx) => ({
      sku: b.sku,
      price: b.pricePaise / 100,
      compareAtPrice: b.compareAtPricePaise
        ? b.compareAtPricePaise / 100
        : null,
      stock: b.stock,
      images: b.images.length > 0 ? b.images : images,
      options: b.options,
      isDefault: idx === 0,
      status: "ACTIVE",
    }));

    setVariants(generatedRows);
    setErrorMessage(null);
  };

  const handleUpdateVariantRow = (
    index: number,
    updates: Partial<VariantRow>,
  ) => {
    setVariants((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...updates } : row)),
    );
  };

  const handleRemoveVariantRow = (index: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  const handleApplyBulkDiscountToVariants = () => {
    const pct = parseFloat(bulkDiscountPct);
    if (isNaN(pct) || pct <= 0 || pct >= 95) {
      setErrorMessage("Enter a valid discount percentage between 1 and 94.");
      return;
    }

    setVariants((prev) =>
      prev.map((v) => {
        const currentMrp =
          v.compareAtPrice && v.compareAtPrice > v.price
            ? v.compareAtPrice
            : compareAtPrice && compareAtPrice > 0
            ? compareAtPrice
            : v.price;
        const discounted = Math.max(1, Math.round(currentMrp * (1 - pct / 100)));
        return {
          ...v,
          compareAtPrice: currentMrp,
          price: discounted,
        };
      }),
    );
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    // Build payload according to ProductFormSchema
    let finalVariants: VariantRow[] = [];

    if (productType === "SIMPLE") {
      if (!simpleSku) {
        setErrorMessage("SKU is required for simple products.");
        setIsSubmitting(false);
        return;
      }

      finalVariants = [
        {
          _id: initialSimple?._id,
          sku: simpleSku.trim().toUpperCase(),
          price: Number(basePrice),
          compareAtPrice:
            simpleComparePrice || compareAtPrice
              ? Number(simpleComparePrice || compareAtPrice)
              : null,
          stock: Number(simpleStock),
          images,
          options: {},
          isDefault: true,
          status: "ACTIVE",
        },
      ];
    } else {
      if (variants.length === 0) {
        setErrorMessage(
          "Please click 'Generate variants' or add at least one variant.",
        );
        setIsSubmitting(false);
        return;
      }
      finalVariants = variants.map((v) => {
        const c = (v.options?.Color || v.options?.color || "").trim();
        const mappedColorImgs = c ? colorImages[c] : undefined;
        const resolvedImages =
          mappedColorImgs && mappedColorImgs.length > 0
            ? mappedColorImgs
            : v.images && v.images.length > 0
            ? v.images
            : images;

        return {
          ...v,
          price: Number(v.price),
          compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
          stock: Number(v.stock),
          images: resolvedImages,
        };
      });
    }

    const payload = {
      name,
      slug,
      description,
      brandId,
      categoryId,
      gender,
      type: productType,
      basePrice: Number(basePrice),
      compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
      status,
      images,
      productAttributes: productType === "VARIABLE" ? attributes : [],
      variants: finalVariants,
    };

    try {
      const endpoint = isEditing
        ? `/api/admin/products/${initialData?._id}`
        : "/api/admin/products";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to save product.");
      }

      router.push("/admin/products");
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving product";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          ⚠️ {errorMessage}
        </div>
      )}

      {/* Top Header & Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {isEditing
              ? `Edit Product: ${initialData?.name}`
              : "Create New Product"}
          </h1>
          <p className="text-xs text-neutral-500">
            Configure catalog item details, attributes, inventory SKUs, and
            imagery.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-4 py-2 rounded-xl text-xs font-semibold border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 shadow-sm transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 rounded-xl text-xs font-semibold bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-900 shadow-sm transition-all"
          >
            {isSubmitting
              ? "Saving..."
              : isEditing
                ? "Update Product"
                : "Publish Product"}
          </button>
        </div>
      </div>

      {/* General Information & Inventory Tab */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left Column (2 Cols): Core Info, Type Selector, Variants */}
        <div className="space-y-6 lg:col-span-2">
          {/* Section: Basic Details */}
          <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
              General Information
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Classic Pure Linen Oxford Shirt"
                  className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 shadow-sm focus:border-black focus:ring-1 focus:ring-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    URL Slug *
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoSlug}
                    className="text-[11px] font-semibold text-neutral-500 hover:text-black dark:hover:text-white"
                  >
                    Auto-Generate
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="classic-pure-linen-oxford-shirt"
                  className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono text-neutral-900 shadow-sm focus:border-black focus:ring-1 focus:ring-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Selling Price (₹ INR) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={basePrice}
                  onChange={(e) =>
                    setBasePrice(parseFloat(e.target.value) || 0)
                  }
                  placeholder="1499.00"
                  className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 shadow-sm focus:border-black focus:ring-1 focus:ring-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Actual / MRP Compare-At Price (₹)
                  </label>
                  {compareAtPrice && compareAtPrice > basePrice && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                      {Math.round(((compareAtPrice - basePrice) / compareAtPrice) * 100)}% OFF
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={compareAtPrice ?? ""}
                  onChange={(e) => {
                    const val = e.target.value ? parseFloat(e.target.value) : null;
                    setCompareAtPrice(val);
                    if (productType === "SIMPLE") {
                      setSimpleComparePrice(val);
                    }
                  }}
                  placeholder="Optional struck-through MRP (e.g. 1999)"
                  className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 shadow-sm focus:border-black focus:ring-1 focus:ring-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Description *
                </label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detailed fabric description, fit, and styling recommendations..."
                  className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 shadow-sm focus:border-black focus:ring-1 focus:ring-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                />
              </div>
            </div>
          </div>

          {/* Section: Product Type Selector (SIMPLE vs VARIABLE) */}
          <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
                  Product Type & Variants
                </h2>
                <p className="text-xs text-neutral-500">
                  Choose whether this item sells as a single standalone SKU or
                  multiple combinations (Size, Color).
                </p>
              </div>

              {/* Type Switch Pill */}
              <div className="flex rounded-lg border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-700 dark:bg-neutral-800">
                <button
                  type="button"
                  onClick={() => setProductType("SIMPLE")}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                    productType === "SIMPLE"
                      ? "bg-white text-black shadow-xs dark:bg-neutral-900 dark:text-white"
                      : "text-neutral-600 hover:text-black dark:text-neutral-400 dark:hover:text-white"
                  }`}
                >
                  Simple Product
                </button>
                <button
                  type="button"
                  onClick={() => setProductType("VARIABLE")}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                    productType === "VARIABLE"
                      ? "bg-white text-black shadow-xs dark:bg-neutral-900 dark:text-white"
                      : "text-neutral-600 hover:text-black dark:text-neutral-400 dark:hover:text-white"
                  }`}
                >
                  Variable Product
                </button>
              </div>
            </div>

            {/* Condition 1: SIMPLE PRODUCT FIELDS */}
            {productType === "SIMPLE" && (
              <div className="mt-4 grid grid-cols-1 gap-4 rounded-lg border border-neutral-100 bg-neutral-50/50 p-4 sm:grid-cols-3 dark:border-neutral-800 dark:bg-neutral-800/40">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    SKU (Unique Identifier) *
                  </label>
                  <input
                    type="text"
                    required
                    value={simpleSku}
                    onChange={(e) => setSimpleSku(e.target.value.toUpperCase())}
                    placeholder="e.g. MH-OXF-WHT-STD"
                    className="mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-mono uppercase text-neutral-900 shadow-sm focus:border-black focus:ring-1 focus:ring-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Compare-At Price (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={simpleComparePrice ?? ""}
                    onChange={(e) =>
                      setSimpleComparePrice(
                        e.target.value ? parseFloat(e.target.value) : null,
                      )
                    }
                    placeholder="2999.00"
                    className="mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-xs text-neutral-900 shadow-sm focus:border-black focus:ring-1 focus:ring-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Initial Stock Count *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={simpleStock}
                    onChange={(e) =>
                      setSimpleStock(parseInt(e.target.value, 10) || 0)
                    }
                    placeholder="50"
                    className="mt-1 block w-full rounded-md border border-neutral-300 px-3 py-1.5 text-xs text-neutral-900 shadow-sm focus:border-black focus:ring-1 focus:ring-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                  />
                </div>
              </div>
            )}

            {/* Condition 2: VARIABLE PRODUCT ATTRIBUTES & GENERATOR */}
            {productType === "VARIABLE" && (
              <div className="mt-4 space-y-6">
                {/* Attribute Setup Panel */}
                <div className="rounded-lg border border-neutral-200 bg-neutral-50/50 p-4 dark:border-neutral-800 dark:bg-neutral-800/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                      Attributes Matrix
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttributes((prev) => [
                          ...prev,
                          {
                            name: "Fabric",
                            values: ["100% Linen", "Cotton Blend"],
                          },
                        ])
                      }
                      className="text-xs font-semibold text-neutral-700 hover:text-black dark:text-neutral-300 dark:hover:text-white"
                    >
                      + Add Attribute
                    </button>
                  </div>

                  <div className="space-y-3">
                    {attributes.map((attr, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white p-3 sm:flex-row sm:items-center dark:border-neutral-700 dark:bg-neutral-800"
                      >
                        <div className="w-full sm:w-1/4">
                          <label className="block text-[11px] font-medium text-neutral-500">
                            Attribute Name
                          </label>
                          <input
                            type="text"
                            value={attr.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setAttributes((prev) =>
                                prev.map((a, i) =>
                                  i === idx ? { ...a, name: val } : a,
                                ),
                              );
                            }}
                            className="mt-1 block w-full rounded border border-neutral-300 px-2.5 py-1 text-xs font-semibold dark:border-neutral-600 dark:bg-neutral-900"
                          />
                        </div>

                        <div className="flex-1">
                          <label className="block text-[11px] font-medium text-neutral-500">
                            {attr.name.toLowerCase() === "color" ||
                            attr.name.toLowerCase() === "colour"
                              ? "Color Values (e.g. Black, Charcoal Grey, Taupe Brown, Dark Olive Green, Navy Blue, White, Mustard Khaki)"
                              : "Comma-Separated Values"}
                          </label>
                          <AttributeValueInput
                            values={attr.values}
                            isColorAttribute={
                              attr.name.toLowerCase() === "color" ||
                              attr.name.toLowerCase() === "colour"
                            }
                            onChange={(newValues) => {
                              setAttributes((prev) =>
                                prev.map((a, i) =>
                                  i === idx ? { ...a, values: newValues } : a,
                                ),
                              );
                            }}
                            placeholder={
                              attr.name.toLowerCase() === "color" ||
                              attr.name.toLowerCase() === "colour"
                                ? "e.g. Black, Charcoal Grey, Taupe Brown, Dark Olive Green, Navy Blue, White, Mustard Khaki"
                                : "e.g. 28, 30, 32 or 32x34, 34x34 or 2-3Y, 3-4Y or S, M, L"
                            }
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setAttributes((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="self-end sm:self-center text-xs text-red-600 hover:text-red-700 font-semibold"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={handleGenerateVariants}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 shadow-sm transition-all"
                    >
                      ⚡ Generate Variants Matrix (
                      {attributes.reduce(
                        (sum, a) => sum * (a.values.length || 1),
                        1,
                      )}{" "}
                      Variants)
                    </button>
                  </div>
                </div>

                {/* Generated Variants Editable Table */}
                {variants.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                        Generated Variants ({variants.length})
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] dark:border-neutral-700 dark:bg-neutral-800">
                          <span className="font-semibold text-neutral-600 dark:text-neutral-300">
                            Bulk Discount:
                          </span>
                          <input
                            type="number"
                            min="1"
                            max="94"
                            value={bulkDiscountPct}
                            onChange={(e) => setBulkDiscountPct(e.target.value)}
                            className="w-12 rounded border border-neutral-300 bg-white px-1.5 py-0.5 text-center text-xs font-bold dark:border-neutral-600 dark:bg-neutral-900"
                          />
                          <span>%</span>
                          <button
                            type="button"
                            onClick={handleApplyBulkDiscountToVariants}
                            className="ml-1 rounded bg-neutral-900 px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900 cursor-pointer"
                          >
                            Apply to All
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-neutral-200 dark:border-neutral-800">
                      <table className="w-full text-left text-xs min-w-[740px]">
                        <thead className="border-b border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-300">
                          <tr>
                            <th className="py-2.5 px-3 font-semibold">
                              Options
                            </th>
                            <th className="py-2.5 px-3 font-semibold">SKU *</th>
                            <th className="py-2.5 px-3 font-semibold">
                              Selling Price (₹) *
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              Actual MRP (₹)
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              Stock *
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              Action
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                          {variants.map((v, vIdx) => {
                            const optionStr = Object.entries(v.options)
                              .map(([k, val]) => `${k}: ${val}`)
                              .join(" / ");
                            const colorName = v.options.Color || v.options.color;
                            const colorHex = colorName ? getColorHex(colorName) : null;
                            const isLight = colorHex ? isLightColor(colorHex) : false;

                            return (
                              <tr
                                key={vIdx}
                                className="transition hover:bg-neutral-50/50 dark:hover:bg-neutral-800/40"
                              >
                                <td className="py-2.5 px-3 font-medium text-neutral-900 dark:text-neutral-100">
                                  <div className="flex items-center gap-2">
                                    {colorHex && (
                                      <span
                                        className={`inline-block w-3.5 h-3.5 rounded-full flex-shrink-0 ${
                                          isLight ? "border border-neutral-300" : "border border-black/20"
                                        }`}
                                        style={{ backgroundColor: colorHex }}
                                        title={`${colorName} (${colorHex})`}
                                      />
                                    )}
                                    <span>{optionStr || "Default Variant"}</span>
                                  </div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <input
                                    type="text"
                                    required
                                    value={v.sku}
                                    onChange={(e) =>
                                      handleUpdateVariantRow(vIdx, {
                                        sku: e.target.value.toUpperCase(),
                                      })
                                    }
                                    className="w-32 rounded border border-neutral-300 px-2 py-1 font-mono text-xs uppercase dark:border-neutral-700 dark:bg-neutral-900"
                                  />
                                </td>
                                <td className="py-2.5 px-3">
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    required
                                    value={v.price}
                                    onChange={(e) =>
                                      handleUpdateVariantRow(vIdx, {
                                        price: parseFloat(e.target.value) || 0,
                                      })
                                    }
                                    className="w-24 rounded border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                                  />
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={v.compareAtPrice ?? ""}
                                      placeholder="MRP"
                                      onChange={(e) =>
                                        handleUpdateVariantRow(vIdx, {
                                          compareAtPrice: e.target.value
                                            ? parseFloat(e.target.value)
                                            : null,
                                        })
                                      }
                                      className="w-24 rounded border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                                    />
                                    {v.compareAtPrice && v.compareAtPrice > v.price && (
                                      <span className="text-[10px] font-bold text-rose-600">
                                        -{Math.round(((v.compareAtPrice - v.price) / v.compareAtPrice) * 100)}%
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <input
                                    type="number"
                                    min="0"
                                    required
                                    value={v.stock}
                                    onChange={(e) =>
                                      handleUpdateVariantRow(vIdx, {
                                        stock:
                                          parseInt(e.target.value, 10) || 0,
                                      })
                                    }
                                    className="w-20 rounded border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                                  />
                                </td>
                                <td className="py-2.5 px-3">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveVariantRow(vIdx)}
                                    className="text-xs font-semibold text-red-600 hover:text-red-700"
                                  >
                                    Remove
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section: Product Photography & Color Tagging */}
          <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <ProductImageUploader
              images={images}
              onChange={setImages}
              availableColors={availableColors}
              colorImages={colorImages}
              onColorImagesChange={handleColorImagesChange}
            />
          </div>
        </div>

        {/* Right Column (1 Col): Taxonomy & Publishing Status */}
        <div className="space-y-6">
          {/* Status & Publication Box */}
          <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
              Publishing Status
            </h2>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Catalog Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "DRAFT" | "ACTIVE")
                }
                className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              >
                <option value="DRAFT">Draft (Hidden from storefront)</option>
                <option value="ACTIVE">Active (Live in catalog)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Department / Gender *
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as "MEN" | "KIDS")}
                className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              >
                <option value="MEN">Men&apos;s Apparel</option>
                <option value="KIDS">Kids&apos; Apparel</option>
              </select>
            </div>
          </div>

          {/* Classification: Brand & Category */}
          <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
              Classification
            </h2>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Brand *
              </label>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              >
                {brands.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Category *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              >
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.gender})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Danger Zone (Edit Mode Only) */}
          {isEditing && initialData?._id && (
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 shadow-xs dark:border-red-950 dark:bg-red-950/20">
              <h2 className="text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
                Danger Zone
              </h2>
              <p className="mt-1 text-[11px] text-neutral-600 dark:text-neutral-400">
                Moving this product to Trash will hide it from the storefront and archive all its variants.
              </p>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(true)}
                className="mt-3 w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-600 shadow-2xs hover:bg-red-50 transition dark:border-red-900 dark:bg-neutral-800 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
              >
                🗑️ Move to Trash
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && initialData?._id && (
        <ProductDeleteModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          products={[
            {
              _id: initialData._id,
              name: name || initialData.name,
              slug: slug || initialData.slug,
              image: images[0] || initialData.images?.[0],
            },
          ]}
          onConfirm={async (reason: string) => {
            const res = await fetch(`/api/admin/products/${initialData._id}`, {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reason }),
            });
            if (!res.ok) {
              const err = await res.json();
              throw new Error(err.error || "Failed to move product to Trash");
            }
            router.push("/admin/products");
          }}
        />
      )}
    </form>
  );
}
