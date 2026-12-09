"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_SHIPPING_SETTINGS,
  computeShippingPaise,
  type StoreShippingSettings,
} from "@/lib/shipping";
import { formatCurrency } from "@/lib/currency";

function paiseToRupeeString(paise: number): string {
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
}

export function ShippingSettingsForm() {
  const [shippingEnabled, setShippingEnabled] = useState<boolean>(
    DEFAULT_SHIPPING_SETTINGS.shippingEnabled,
  );
  const [standardRupeesInput, setStandardRupeesInput] = useState<string>(
    paiseToRupeeString(DEFAULT_SHIPPING_SETTINGS.standardShippingPaise),
  );
  const [thresholdRupeesInput, setThresholdRupeesInput] = useState<string>(
    paiseToRupeeString(DEFAULT_SHIPPING_SETTINGS.freeShippingThresholdPaise),
  );
  const [estimatedDeliveryText, setEstimatedDeliveryText] = useState<string>(
    DEFAULT_SHIPPING_SETTINGS.estimatedDeliveryText,
  );
  const [shippingPolicyNote, setShippingPolicyNote] = useState<string>(
    DEFAULT_SHIPPING_SETTINGS.shippingPolicyNote,
  );

  // Express delivery tier state
  const [expressShippingEnabled, setExpressShippingEnabled] = useState<boolean>(
    DEFAULT_SHIPPING_SETTINGS.expressShippingEnabled,
  );
  const [expressRupeesInput, setExpressRupeesInput] = useState<string>(
    paiseToRupeeString(DEFAULT_SHIPPING_SETTINGS.expressShippingPaise),
  );
  const [expressDeliveryText, setExpressDeliveryText] = useState<string>(
    DEFAULT_SHIPPING_SETTINGS.expressDeliveryText,
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/settings/shipping");
        if (res.ok) {
          const data = await res.json();
          const s = data?.settings as StoreShippingSettings | undefined;
          if (s) {
            setShippingEnabled(s.shippingEnabled);
            setStandardRupeesInput(paiseToRupeeString(s.standardShippingPaise));
            setThresholdRupeesInput(
              paiseToRupeeString(s.freeShippingThresholdPaise),
            );
            setEstimatedDeliveryText(s.estimatedDeliveryText);
            setShippingPolicyNote(s.shippingPolicyNote);
            setExpressShippingEnabled(Boolean(s.expressShippingEnabled));
            setExpressRupeesInput(
              paiseToRupeeString(
                s.expressShippingPaise ??
                  DEFAULT_SHIPPING_SETTINGS.expressShippingPaise,
              ),
            );
            setExpressDeliveryText(
              s.expressDeliveryText ||
                DEFAULT_SHIPPING_SETTINGS.expressDeliveryText,
            );
          }
        }
      } catch (err) {
        console.error("Failed to load shipping settings:", err);
      } finally {
        setIsLoading(false);
      }
    }
    void load();
  }, []);

  const standardPaise = Math.max(
    0,
    Math.round((Number.parseFloat(standardRupeesInput || "0") || 0) * 100),
  );
  const thresholdPaise = Math.max(
    0,
    Math.round((Number.parseFloat(thresholdRupeesInput || "0") || 0) * 100),
  );
  const expressPaise = Math.max(
    0,
    Math.round((Number.parseFloat(expressRupeesInput || "0") || 0) * 100),
  );

  const previewSettings: StoreShippingSettings = {
    shippingEnabled,
    standardShippingPaise: standardPaise,
    freeShippingThresholdPaise: thresholdPaise,
    estimatedDeliveryText:
      estimatedDeliveryText.trim() ||
      DEFAULT_SHIPPING_SETTINGS.estimatedDeliveryText,
    shippingPolicyNote: shippingPolicyNote.trim(),
    expressShippingEnabled,
    expressShippingPaise: expressPaise,
    expressDeliveryText:
      expressDeliveryText.trim() ||
      DEFAULT_SHIPPING_SETTINGS.expressDeliveryText,
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/settings/shipping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(previewSettings),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save shipping charges");
      }
      if (data.settings) {
        const s = data.settings as StoreShippingSettings;
        setShippingEnabled(s.shippingEnabled);
        setStandardRupeesInput(paiseToRupeeString(s.standardShippingPaise));
        setThresholdRupeesInput(
          paiseToRupeeString(s.freeShippingThresholdPaise),
        );
        setEstimatedDeliveryText(s.estimatedDeliveryText);
        setShippingPolicyNote(s.shippingPolicyNote);
        setExpressShippingEnabled(Boolean(s.expressShippingEnabled));
        setExpressRupeesInput(paiseToRupeeString(s.expressShippingPaise));
        setExpressDeliveryText(s.expressDeliveryText);
      }
      setFeedback({
        type: "success",
        message: "Shipping charges & delivery policy updated successfully!",
      });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to save shipping settings",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-8 dark:border-neutral-800 dark:bg-neutral-900 animate-pulse space-y-4">
        <div className="h-6 w-56 bg-neutral-200 rounded dark:bg-neutral-800" />
        <div className="h-24 bg-neutral-100 rounded-xl dark:bg-neutral-800" />
      </div>
    );
  }

  const sampleLowSubtotalPaise = 99900; // ₹999
  const sampleLowShippingPaise = computeShippingPaise(
    sampleLowSubtotalPaise,
    previewSettings,
    "STANDARD",
  );
  const sampleExpressShippingPaise = computeShippingPaise(
    sampleLowSubtotalPaise,
    previewSettings,
    "EXPRESS",
  );

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium border ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800"
              : "bg-red-50 text-red-800 border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-800"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Standard Shipping Charges Card */}
      <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden">
        <div className="border-b border-neutral-100 px-6 py-5 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <span>🚚</span> Standard Shipping Charges &amp; Free Threshold
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Configure standard delivery fees, complimentary free-shipping minimum order, and storefront shipping details.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={shippingEnabled}
                onChange={(e) => setShippingEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-none rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-neutral-600 peer-checked:bg-emerald-600"></div>
            </label>
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {shippingEnabled ? "Shipping Rules Active" : "Free Shipping Storewide"}
            </span>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Inputs */}
            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Standard Shipping Charge (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      disabled={!shippingEnabled}
                      value={standardRupeesInput}
                      onChange={(e) => setStandardRupeesInput(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white pl-7 pr-3.5 py-2.5 text-xs text-neutral-900 focus:border-black focus:outline-none disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-1">
                    Stored server-side as {standardPaise} paise.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Free Shipping Minimum (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      disabled={!shippingEnabled}
                      value={thresholdRupeesInput}
                      onChange={(e) => setThresholdRupeesInput(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white pl-7 pr-3.5 py-2.5 text-xs text-neutral-900 focus:border-black focus:outline-none disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-1">
                    Set 0 to charge flat shipping on all orders regardless of value.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Standard Delivery Timeline <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  placeholder="e.g. 3–5 business days across India"
                  value={estimatedDeliveryText}
                  onChange={(e) => setEstimatedDeliveryText(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-xs text-neutral-900 focus:border-black focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Shipping Charge Details Note
                </label>
                <textarea
                  rows={3}
                  maxLength={300}
                  placeholder="Displayed in Cart, Checkout, and Product pages..."
                  value={shippingPolicyNote}
                  onChange={(e) => setShippingPolicyNote(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-xs text-neutral-900 focus:border-black focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                />
              </div>
            </div>

            {/* Right Live Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-neutral-200 bg-[#F8FAFC] p-5 dark:border-neutral-800 dark:bg-neutral-800/40 space-y-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
                  Live Storefront Shipping Summary
                </span>

                <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3 text-xs dark:border-neutral-700 dark:bg-neutral-900">
                  <div className="flex justify-between items-center">
                    <span className="text-neutral-500">Policy Status</span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                        !shippingEnabled || standardPaise === 0
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-blue-100 text-blue-900"
                      }`}
                    >
                      {!shippingEnabled || standardPaise === 0
                        ? "Complimentary All Orders"
                        : "Threshold Active"}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-neutral-500">Standard Shipping</span>
                    <span className="font-mono font-bold text-neutral-900 dark:text-neutral-100">
                      {!shippingEnabled || standardPaise === 0
                        ? "Free (₹0)"
                        : formatCurrency(standardPaise)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-neutral-500">Free Above</span>
                    <span className="font-mono font-bold text-neutral-900 dark:text-neutral-100">
                      {!shippingEnabled || standardPaise === 0
                        ? "All Orders"
                        : thresholdPaise > 0
                        ? formatCurrency(thresholdPaise)
                        : "None (Flat Rate)"}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-neutral-500">Express Delivery</span>
                    <span className="font-mono font-bold text-neutral-900 dark:text-neutral-100">
                      {expressShippingEnabled
                        ? formatCurrency(expressPaise)
                        : "Disabled"}
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-neutral-100 dark:border-neutral-800 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-[11px] text-neutral-500">
                        Sample ₹999 Order (Standard):
                      </span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {sampleLowShippingPaise === 0
                          ? "Free"
                          : `+${formatCurrency(sampleLowShippingPaise)}`}
                      </span>
                    </div>
                    {expressShippingEnabled && (
                      <div className="flex justify-between items-center">
                        <span className="text-[11px] text-neutral-500">
                          Sample ₹999 Order (Express):
                        </span>
                        <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                          +{formatCurrency(sampleExpressShippingPaise)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Express Priority Delivery Tier Card */}
      <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden">
        <div className="border-b border-neutral-100 px-6 py-5 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <span>⚡</span> Express Delivery Tier (Optional at Checkout)
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Let customers upgrade to priority air dispatch at checkout for an extra shipping fee.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={expressShippingEnabled}
                onChange={(e) => setExpressShippingEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-none rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-neutral-600 peer-checked:bg-emerald-600"></div>
            </label>
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {expressShippingEnabled ? "Express Active" : "Disabled"}
            </span>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                Express Shipping Fee (₹)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400">
                  ₹
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  disabled={!expressShippingEnabled}
                  value={expressRupeesInput}
                  onChange={(e) => setExpressRupeesInput(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white pl-7 pr-3.5 py-2.5 text-xs text-neutral-900 focus:border-black focus:outline-none disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 font-mono"
                />
              </div>
              <p className="text-[11px] text-neutral-400 mt-1">
                Stored server-side as {expressPaise} paise.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                Express Delivery Timeline
              </label>
              <input
                type="text"
                disabled={!expressShippingEnabled}
                maxLength={120}
                placeholder="e.g. 1–2 business days (Priority Dispatch)"
                value={expressDeliveryText}
                onChange={(e) => setExpressDeliveryText(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-xs text-neutral-900 focus:border-black focus:outline-none disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-neutral-900 px-6 py-2.5 text-xs font-bold text-white hover:bg-black transition dark:bg-white dark:text-black dark:hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? "Saving Shipping Settings..." : "Save Shipping Settings"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

