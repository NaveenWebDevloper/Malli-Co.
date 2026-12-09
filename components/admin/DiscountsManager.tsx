"use client";

import React, { useState, useEffect, useCallback } from "react";
import { formatCurrency } from "@/lib/currency";

interface StoreDiscountRule {
  id: string;
  name: string;
  slug: string;
  type: "FESTIVE" | "SEASONAL" | "FLASH" | "CLEARANCE" | "NEW_YEAR" | "CUSTOM";
  description?: string;
  startsAt: string;
  endsAt: string;
  active: boolean;
  priority: number;
  discount: {
    kind: "PERCENT" | "FLAT";
    value: number;
    maxDiscountAmount?: number;
  };
  scope: {
    mode: "ALL" | "CATEGORIES" | "BRANDS" | "COLLECTIONS" | "PRODUCTS";
    ids?: string[];
    gender?: "MEN" | "KIDS";
  };
  display: {
    badgeLabel?: string;
    themeColor?: string;
    showCountdown?: boolean;
    landingEnabled?: boolean;
  };
  status: "LIVE" | "SCHEDULED" | "ENDED" | "PAUSED";
  scopeSummary: string;
  affectedCount: number;
}

interface CouponRule {
  id: string;
  code: string;
  title: string;
  description?: string;
  kind: "PERCENT" | "FLAT";
  value: number;
  maxDiscountPaise?: number;
  minOrderPaise: number;
  usageLimit?: number;
  usedCount: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
  status: "LIVE" | "SCHEDULED" | "ENDED" | "PAUSED" | "EXHAUSTED";
}

interface SelectOption {
  id: string;
  name: string;
}

function toDatetimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function slugify(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

const STATUS_BADGES: Record<string, string> = {
  LIVE: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800",
  SCHEDULED: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800",
  PAUSED: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800",
  ENDED: "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700",
  EXHAUSTED: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800",
};

export function DiscountsManager() {
  const [activeTab, setActiveTab] = useState<"storefront" | "coupons">("storefront");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  // Storefront Discount Rules State
  const [rules, setRules] = useState<StoreDiscountRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [categories, setCategories] = useState<SelectOption[]>([]);
  const [brands, setBrands] = useState<SelectOption[]>([]);
  const [collections, setCollections] = useState<SelectOption[]>([]);
  const [products, setProducts] = useState<SelectOption[]>([]);

  // Storefront Discount Modal State
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleSaving, setRuleSaving] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    name: "",
    slug: "",
    description: "",
    kind: "PERCENT" as "PERCENT" | "FLAT",
    value: "15",
    maxDiscountRupees: "",
    scopeMode: "ALL" as "ALL" | "CATEGORIES" | "BRANDS" | "COLLECTIONS" | "PRODUCTS",
    scopeIds: [] as string[],
    gender: "ALL" as "ALL" | "MEN" | "KIDS",
    priority: "10",
    badgeLabel: "15% OFF",
    startsAt: toDatetimeLocal(new Date()),
    endsAt: toDatetimeLocal(new Date(Date.now() + 90 * 86400000)),
    active: true,
  });

  // Checkout Coupons State
  const [coupons, setCoupons] = useState<CouponRule[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(true);

  // Coupon Modal State
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponSaving, setCouponSaving] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: "",
    title: "",
    description: "",
    kind: "PERCENT" as "PERCENT" | "FLAT",
    value: "10",
    maxDiscountRupees: "",
    minOrderRupees: "0",
    usageLimit: "",
    startsAt: toDatetimeLocal(new Date()),
    endsAt: toDatetimeLocal(new Date(Date.now() + 90 * 86400000)),
    active: true,
  });

  const notify = (text: string, type: "success" | "error" = "success") => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadRules = useCallback(async () => {
    setRulesLoading(true);
    try {
      const res = await fetch("/api/admin/campaigns");
      const data = await res.json();
      if (res.ok && Array.isArray(data.campaigns)) {
        setRules(data.campaigns);
      }
    } catch {
      notify("Failed to load storefront discount rules.", "error");
    } finally {
      setRulesLoading(false);
    }
  }, []);

  const loadCoupons = useCallback(async () => {
    setCouponsLoading(true);
    try {
      const res = await fetch("/api/admin/coupons");
      const data = await res.json();
      if (res.ok && Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
      }
    } catch {
      notify("Failed to load promo codes.", "error");
    } finally {
      setCouponsLoading(false);
    }
  }, []);

  const loadScopeMetadata = useCallback(async () => {
    try {
      const [catRes, brandRes, colRes, prodRes] = await Promise.all([
        fetch("/api/admin/categories"),
        fetch("/api/admin/brands"),
        fetch("/api/admin/collections"),
        fetch("/api/admin/products?limit=100"),
      ]);

      if (catRes.ok) {
        const d = await catRes.json();
        if (d.categories) {
          setCategories(
            d.categories.map((c: { id?: string; _id?: string; name: string }) => ({
              id: c.id || String(c._id),
              name: c.name,
            })),
          );
        }
      }
      if (brandRes.ok) {
        const d = await brandRes.json();
        if (d.brands) {
          setBrands(
            d.brands.map((b: { id?: string; _id?: string; name: string }) => ({
              id: b.id || String(b._id),
              name: b.name,
            })),
          );
        }
      }
      if (colRes.ok) {
        const d = await colRes.json();
        if (d.collections) {
          setCollections(
            d.collections.map((c: { id?: string; _id?: string; title?: string; name: string }) => ({
              id: c.id || String(c._id),
              name: c.title || c.name,
            })),
          );
        }
      }
      if (prodRes.ok) {
        const d = await prodRes.json();
        if (d.products) {
          setProducts(
            d.products.map((p: { id?: string; _id?: string; name: string }) => ({
              id: p.id || String(p._id),
              name: p.name,
            })),
          );
        }
      }
    } catch {
      // safe fallback
    }
  }, []);

  useEffect(() => {
    loadRules();
    loadCoupons();
    loadScopeMetadata();
  }, [loadRules, loadCoupons, loadScopeMetadata]);

  // Storefront Discount Rule Handlers
  const openNewRuleModal = () => {
    setEditingRuleId(null);
    const now = new Date();
    const later = new Date(Date.now() + 90 * 86400000);
    setRuleForm({
      name: "",
      slug: "",
      description: "",
      kind: "PERCENT",
      value: "15",
      maxDiscountRupees: "",
      scopeMode: "ALL",
      scopeIds: [],
      gender: "ALL",
      priority: "10",
      badgeLabel: "15% OFF",
      startsAt: toDatetimeLocal(now),
      endsAt: toDatetimeLocal(later),
      active: true,
    });
    setIsRuleModalOpen(true);
  };

  const openEditRuleModal = (rule: StoreDiscountRule) => {
    setEditingRuleId(rule.id);
    setRuleForm({
      name: rule.name,
      slug: rule.slug,
      description: rule.description || "",
      kind: rule.discount.kind,
      value:
        rule.discount.kind === "PERCENT"
          ? String(rule.discount.value)
          : String(Math.round(rule.discount.value / 100)),
      maxDiscountRupees: rule.discount.maxDiscountAmount
        ? String(Math.round(rule.discount.maxDiscountAmount / 100))
        : "",
      scopeMode: rule.scope?.mode || "ALL",
      scopeIds: rule.scope?.ids || [],
      gender: rule.scope?.gender || "ALL",
      priority: String(rule.priority ?? 10),
      badgeLabel: rule.display?.badgeLabel || "OFFER",
      startsAt: toDatetimeLocal(new Date(rule.startsAt)),
      endsAt: toDatetimeLocal(new Date(rule.endsAt)),
      active: rule.active,
    });
    setIsRuleModalOpen(true);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setRuleSaving(true);

    try {
      const numericVal = Number(ruleForm.value);
      const discountValue =
        ruleForm.kind === "PERCENT" ? Math.round(numericVal) : Math.round(numericVal * 100);
      const maxCapPaise = ruleForm.maxDiscountRupees
        ? Math.round(Number(ruleForm.maxDiscountRupees) * 100)
        : undefined;

      const finalSlug =
        ruleForm.slug.trim() || `${slugify(ruleForm.name || "discount")}-${Date.now().toString(36)}`;

      const payload = {
        name: ruleForm.name.trim(),
        slug: finalSlug,
        type: "CUSTOM",
        description: ruleForm.description.trim(),
        startsAt: new Date(ruleForm.startsAt).toISOString(),
        endsAt: new Date(ruleForm.endsAt).toISOString(),
        active: ruleForm.active,
        priority: parseInt(ruleForm.priority, 10) || 10,
        discount: {
          kind: ruleForm.kind,
          value: discountValue,
          maxDiscountAmount: maxCapPaise,
        },
        scope: {
          mode: ruleForm.scopeMode,
          ids: ruleForm.scopeMode === "ALL" ? [] : ruleForm.scopeIds,
          gender: ruleForm.gender === "ALL" ? undefined : ruleForm.gender,
          excludeProductIds: [],
        },
        display: {
          badgeLabel: (ruleForm.badgeLabel.trim() || "OFFER").slice(0, 20),
          themeColor: "#E11D48",
          showCountdown: false,
          landingEnabled: false,
        },
      };

      const url = editingRuleId
        ? `/api/admin/campaigns/${editingRuleId}`
        : "/api/admin/campaigns";
      const method = editingRuleId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save discount rule");
      }

      notify(editingRuleId ? "Discount rule updated!" : "Storefront discount created!");
      setIsRuleModalOpen(false);
      await loadRules();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save rule", "error");
    } finally {
      setRuleSaving(false);
    }
  };

  const handleToggleRuleActive = async (rule: StoreDiscountRule) => {
    try {
      const res = await fetch(`/api/admin/campaigns/${rule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !rule.active }),
      });
      if (!res.ok) throw new Error("Failed to toggle rule status");
      notify(rule.active ? `Paused "${rule.name}"` : `Activated "${rule.name}"`);
      await loadRules();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Toggle failed", "error");
    }
  };

  const handleDeleteRule = async (rule: StoreDiscountRule) => {
    if (!confirm(`Delete discount "${rule.name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/campaigns/${rule.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete rule");
      notify(`Deleted "${rule.name}"`);
      await loadRules();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  // Coupon Handlers
  const openNewCouponModal = () => {
    setEditingCouponId(null);
    const now = new Date();
    const later = new Date(Date.now() + 90 * 86400000);
    setCouponForm({
      code: "",
      title: "",
      description: "",
      kind: "PERCENT",
      value: "10",
      maxDiscountRupees: "",
      minOrderRupees: "0",
      usageLimit: "",
      startsAt: toDatetimeLocal(now),
      endsAt: toDatetimeLocal(later),
      active: true,
    });
    setIsCouponModalOpen(true);
  };

  const openEditCouponModal = (coupon: CouponRule) => {
    setEditingCouponId(coupon.id);
    setCouponForm({
      code: coupon.code,
      title: coupon.title,
      description: coupon.description || "",
      kind: coupon.kind,
      value:
        coupon.kind === "PERCENT"
          ? String(coupon.value)
          : String(Math.round(coupon.value / 100)),
      maxDiscountRupees: coupon.maxDiscountPaise
        ? String(Math.round(coupon.maxDiscountPaise / 100))
        : "",
      minOrderRupees: String(Math.round((coupon.minOrderPaise || 0) / 100)),
      usageLimit: coupon.usageLimit ? String(coupon.usageLimit) : "",
      startsAt: toDatetimeLocal(new Date(coupon.startsAt)),
      endsAt: toDatetimeLocal(new Date(coupon.endsAt)),
      active: coupon.active,
    });
    setIsCouponModalOpen(true);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponSaving(true);

    try {
      const numericVal = Number(couponForm.value);
      const valuePaiseOrPct =
        couponForm.kind === "PERCENT" ? Math.round(numericVal) : Math.round(numericVal * 100);

      const payload = {
        code: couponForm.code.trim().toUpperCase(),
        title: couponForm.title.trim(),
        description: couponForm.description.trim(),
        kind: couponForm.kind,
        value: valuePaiseOrPct,
        maxDiscountPaise: couponForm.maxDiscountRupees
          ? Math.round(Number(couponForm.maxDiscountRupees) * 100)
          : null,
        minOrderPaise: Math.round((Number(couponForm.minOrderRupees) || 0) * 100),
        usageLimit: couponForm.usageLimit ? parseInt(couponForm.usageLimit, 10) : null,
        startsAt: new Date(couponForm.startsAt).toISOString(),
        endsAt: new Date(couponForm.endsAt).toISOString(),
        active: couponForm.active,
      };

      const url = editingCouponId
        ? `/api/admin/coupons/${editingCouponId}`
        : "/api/admin/coupons";
      const method = editingCouponId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save coupon");
      }

      notify(editingCouponId ? "Coupon updated!" : `Coupon ${payload.code} created!`);
      setIsCouponModalOpen(false);
      await loadCoupons();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save coupon", "error");
    } finally {
      setCouponSaving(false);
    }
  };

  const handleToggleCouponActive = async (coupon: CouponRule) => {
    try {
      const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !coupon.active }),
      });
      if (!res.ok) throw new Error("Failed to update coupon");
      notify(coupon.active ? `Paused ${coupon.code}` : `Activated ${coupon.code}`);
      await loadCoupons();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Toggle failed", "error");
    }
  };

  const handleDeleteCoupon = async (coupon: CouponRule) => {
    if (!confirm(`Delete promo code "${coupon.code}"?`)) return;
    try {
      const res = await fetch(`/api/admin/coupons/${coupon.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete coupon");
      notify(`Deleted coupon ${coupon.code}`);
      await loadCoupons();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  const scopeOptionsList =
    ruleForm.scopeMode === "CATEGORIES"
      ? categories
      : ruleForm.scopeMode === "BRANDS"
      ? brands
      : ruleForm.scopeMode === "COLLECTIONS"
      ? collections
      : ruleForm.scopeMode === "PRODUCTS"
      ? products
      : [];

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Discounts &amp; Promo Codes
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Create automatic storefront card discounts (with struck-through actual price) and checkout coupon codes.
          </p>
        </div>

        <button
          type="button"
          onClick={activeTab === "storefront" ? openNewRuleModal : openNewCouponModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 shadow-sm cursor-pointer transition"
        >
          <span>+</span>
          <span>
            {activeTab === "storefront"
              ? "Create Storefront Discount"
              : "Create Promo Code"}
          </span>
        </button>
      </div>

      {/* Toast Notice */}
      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold ${
            toast.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-800 gap-6">
        <button
          type="button"
          onClick={() => setActiveTab("storefront")}
          className={`pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            activeTab === "storefront"
              ? "border-neutral-900 text-neutral-900 dark:border-white dark:text-white"
              : "border-transparent text-neutral-500 hover:text-neutral-800"
          }`}
        >
          Storefront Discounts ({rules.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("coupons")}
          className={`pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            activeTab === "coupons"
              ? "border-neutral-900 text-neutral-900 dark:border-white dark:text-white"
              : "border-transparent text-neutral-500 hover:text-neutral-800"
          }`}
        >
          Checkout Coupon Codes ({coupons.length})
        </button>
      </div>

      {/* TAB 1: STOREFRONT AUTO DISCOUNTS */}
      {activeTab === "storefront" && (
        <div className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden shadow-xs">
          {rulesLoading ? (
            <div className="p-10 text-center text-xs text-neutral-500">
              Loading discount rules...
            </div>
          ) : rules.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                No active storefront discount rules yet
              </p>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                Create a storewide or category discount to automatically show discounted prices and struck-through original prices across product cards.
              </p>
              <button
                type="button"
                onClick={openNewRuleModal}
                className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-bold cursor-pointer"
              >
                + Create First Discount
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-800/70 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Discount Name</th>
                    <th className="py-3 px-4 font-semibold">Offer</th>
                    <th className="py-3 px-4 font-semibold">Target Scope</th>
                    <th className="py-3 px-4 font-semibold">Badge</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Priority</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {rules.map((r) => (
                    <tr key={r.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-800/30">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-neutral-900 dark:text-neutral-100">
                          {r.name}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {new Date(r.startsAt).toLocaleDateString("en-IN")} –{" "}
                          {new Date(r.endsAt).toLocaleDateString("en-IN")}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-rose-600">
                        {r.discount.kind === "PERCENT"
                          ? `${r.discount.value}% OFF`
                          : `Flat ${formatCurrency(r.discount.value)} OFF`}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-700 dark:text-neutral-300">
                        <span>{r.scopeSummary}</span>
                        <span className="block text-[11px] text-neutral-400">
                          {r.affectedCount} product(s)
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold uppercase">
                          {r.display?.badgeLabel || "OFFER"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                            STATUS_BADGES[r.status] || STATUS_BADGES.PAUSED
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono">{r.priority}</td>
                      <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleRuleActive(r)}
                          className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          {r.active ? "Pause" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditRuleModal(r)}
                          className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(r)}
                          className="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 font-semibold hover:bg-red-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CHECKOUT PROMO & COUPON CODES */}
      {activeTab === "coupons" && (
        <div className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden shadow-xs">
          {couponsLoading ? (
            <div className="p-10 text-center text-xs text-neutral-500">
              Loading coupon codes...
            </div>
          ) : coupons.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                No checkout promo codes created yet
              </p>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                Create coupon codes like MALLI10 or SAVE200 that customers can enter during checkout.
              </p>
              <button
                type="button"
                onClick={openNewCouponModal}
                className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-bold cursor-pointer"
              >
                + Create First Coupon Code
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-800/70 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Code</th>
                    <th className="py-3 px-4 font-semibold">Title &amp; Terms</th>
                    <th className="py-3 px-4 font-semibold">Discount</th>
                    <th className="py-3 px-4 font-semibold">Usage</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {coupons.map((c) => (
                    <tr key={c.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-800/30">
                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-neutral-900 text-white font-mono font-bold text-xs tracking-wider dark:bg-white dark:text-neutral-900">
                          {c.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-neutral-900 dark:text-neutral-100">
                          {c.title}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          Min order: {c.minOrderPaise > 0 ? formatCurrency(c.minOrderPaise) : "No min"} •{" "}
                          {new Date(c.startsAt).toLocaleDateString("en-IN")} –{" "}
                          {new Date(c.endsAt).toLocaleDateString("en-IN")}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-emerald-700 dark:text-emerald-400">
                        {c.kind === "PERCENT"
                          ? `${c.value}% OFF`
                          : `${formatCurrency(c.value)} OFF`}
                        {c.maxDiscountPaise ? (
                          <span className="block text-[10px] font-normal text-neutral-500">
                            Cap: {formatCurrency(c.maxDiscountPaise)}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {c.usedCount}
                        {c.usageLimit ? ` / ${c.usageLimit}` : " / ∞"}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                            STATUS_BADGES[c.status] || STATUS_BADGES.PAUSED
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleCouponActive(c)}
                          className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          {c.active ? "Pause" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCouponModal(c)}
                          className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCoupon(c)}
                          className="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 font-semibold hover:bg-red-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: CREATE / EDIT STOREFRONT DISCOUNT */}
      {isRuleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-neutral-900 p-6 shadow-2xl border border-neutral-200 dark:border-neutral-800 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                {editingRuleId ? "Edit Storefront Discount" : "Create Storefront Discount"}
              </h2>
              <button
                type="button"
                onClick={() => setIsRuleModalOpen(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold mb-1">Discount Name *</label>
                  <input
                    type="text"
                    required
                    value={ruleForm.name}
                    onChange={(e) =>
                      setRuleForm((prev) => ({
                        ...prev,
                        name: e.target.value,
                        slug: prev.slug || slugify(e.target.value),
                      }))
                    }
                    placeholder="e.g. Storewide 15% Off"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Card Badge Label *</label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={ruleForm.badgeLabel}
                    onChange={(e) => setRuleForm((p) => ({ ...p, badgeLabel: e.target.value }))}
                    placeholder="e.g. 15% OFF"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Discount Kind *</label>
                  <select
                    value={ruleForm.kind}
                    onChange={(e) =>
                      setRuleForm((p) => ({
                        ...p,
                        kind: e.target.value as "PERCENT" | "FLAT",
                      }))
                    }
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  >
                    <option value="PERCENT">Percentage (% OFF)</option>
                    <option value="FLAT">Flat Amount (₹ OFF)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1">
                    {ruleForm.kind === "PERCENT" ? "Percentage (1-90%) *" : "Flat Rupees Off (₹) *"}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={ruleForm.kind === "PERCENT" ? "90" : undefined}
                    value={ruleForm.value}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRuleForm((p) => ({
                        ...p,
                        value: val,
                        badgeLabel:
                          p.kind === "PERCENT" && val ? `${val}% OFF` : p.badgeLabel,
                      }));
                    }}
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Applies To Scope *</label>
                  <select
                    value={ruleForm.scopeMode}
                    onChange={(e) =>
                      setRuleForm((p) => ({
                        ...p,
                        scopeMode: e.target.value as typeof ruleForm.scopeMode,
                        scopeIds: [],
                      }))
                    }
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  >
                    <option value="ALL">All Storefront Products</option>
                    <option value="CATEGORIES">Specific Categories</option>
                    <option value="BRANDS">Specific Brands</option>
                    <option value="COLLECTIONS">Specific Collections</option>
                    <option value="PRODUCTS">Specific Products</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1">Department Filter</label>
                  <select
                    value={ruleForm.gender}
                    onChange={(e) =>
                      setRuleForm((p) => ({
                        ...p,
                        gender: e.target.value as "ALL" | "MEN" | "KIDS",
                      }))
                    }
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  >
                    <option value="ALL">All (Men &amp; Kids)</option>
                    <option value="MEN">Men Only</option>
                    <option value="KIDS">Kids Only</option>
                  </select>
                </div>
              </div>

              {ruleForm.scopeMode !== "ALL" && (
                <div>
                  <label className="block font-bold mb-1">
                    Select {ruleForm.scopeMode.toLowerCase()} ({ruleForm.scopeIds.length} selected)
                  </label>
                  <div className="max-h-40 overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {scopeOptionsList.map((opt) => {
                      const checked = ruleForm.scopeIds.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setRuleForm((p) => ({
                                ...p,
                                scopeIds: checked
                                  ? p.scopeIds.filter((id) => id !== opt.id)
                                  : [...p.scopeIds, opt.id],
                              }))
                            }
                          />
                          <span className="truncate">{opt.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold mb-1">Start Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={ruleForm.startsAt}
                    onChange={(e) => setRuleForm((p) => ({ ...p, startsAt: e.target.value }))}
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">End Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={ruleForm.endsAt}
                    onChange={(e) => setRuleForm((p) => ({ ...p, endsAt: e.target.value }))}
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Priority (Higher Wins)</label>
                  <input
                    type="number"
                    value={ruleForm.priority}
                    onChange={(e) => setRuleForm((p) => ({ ...p, priority: e.target.value }))}
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ruleForm.active}
                  onChange={(e) => setRuleForm((p) => ({ ...p, active: e.target.checked }))}
                />
                <span className="font-bold">Active (Live immediately on storefront)</span>
              </label>

              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRuleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={ruleSaving}
                  className="px-5 py-2 rounded-xl bg-neutral-900 text-white font-bold dark:bg-white dark:text-neutral-900 disabled:opacity-50 cursor-pointer"
                >
                  {ruleSaving ? "Saving..." : "Save Discount"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CREATE / EDIT CHECKOUT COUPON */}
      {isCouponModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-neutral-900 p-6 shadow-2xl border border-neutral-200 dark:border-neutral-800 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                {editingCouponId ? "Edit Promo Code" : "Create Checkout Promo Code"}
              </h2>
              <button
                type="button"
                onClick={() => setIsCouponModalOpen(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold mb-1">Promo Code *</label>
                  <input
                    type="text"
                    required
                    value={couponForm.code}
                    onChange={(e) =>
                      setCouponForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                    }
                    placeholder="e.g. MALLI10"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 font-mono uppercase font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Offer Title *</label>
                  <input
                    type="text"
                    required
                    value={couponForm.title}
                    onChange={(e) => setCouponForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Welcome 10% Extra Off"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Discount Kind *</label>
                  <select
                    value={couponForm.kind}
                    onChange={(e) =>
                      setCouponForm((p) => ({
                        ...p,
                        kind: e.target.value as "PERCENT" | "FLAT",
                      }))
                    }
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  >
                    <option value="PERCENT">Percentage (% OFF)</option>
                    <option value="FLAT">Flat Rupees (₹ OFF)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1">
                    {couponForm.kind === "PERCENT" ? "Percentage (1-90%) *" : "Flat Rupees Off (₹) *"}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={couponForm.kind === "PERCENT" ? "90" : undefined}
                    value={couponForm.value}
                    onChange={(e) => setCouponForm((p) => ({ ...p, value: e.target.value }))}
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Minimum Order Subtotal (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={couponForm.minOrderRupees}
                    onChange={(e) => setCouponForm((p) => ({ ...p, minOrderRupees: e.target.value }))}
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Max Discount Cap (₹, optional)</label>
                  <input
                    type="number"
                    min="1"
                    value={couponForm.maxDiscountRupees}
                    onChange={(e) =>
                      setCouponForm((p) => ({ ...p, maxDiscountRupees: e.target.value }))
                    }
                    placeholder="No limit"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Max Redemptions (optional)</label>
                  <input
                    type="number"
                    min="1"
                    value={couponForm.usageLimit}
                    onChange={(e) => setCouponForm((p) => ({ ...p, usageLimit: e.target.value }))}
                    placeholder="Unlimited"
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Start Date *</label>
                  <input
                    type="datetime-local"
                    required
                    value={couponForm.startsAt}
                    onChange={(e) => setCouponForm((p) => ({ ...p, startsAt: e.target.value }))}
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">End Date *</label>
                  <input
                    type="datetime-local"
                    required
                    value={couponForm.endsAt}
                    onChange={(e) => setCouponForm((p) => ({ ...p, endsAt: e.target.value }))}
                    className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={couponForm.active}
                  onChange={(e) => setCouponForm((p) => ({ ...p, active: e.target.checked }))}
                />
                <span className="font-bold">Active (Accepting redemptions at checkout)</span>
              </label>

              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCouponModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={couponSaving}
                  className="px-5 py-2 rounded-xl bg-neutral-900 text-white font-bold dark:bg-white dark:text-neutral-900 disabled:opacity-50 cursor-pointer"
                >
                  {couponSaving ? "Saving..." : "Save Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

