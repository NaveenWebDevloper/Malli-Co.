"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "./CartContext";
import { formatCurrency } from "@/lib/currency";
import { DEFAULT_SHIPPING_SETTINGS } from "@/lib/shipping";

export function CartPageView() {
  const { cart, updateQuantity, removeFromCart, isLoading } = useCart();
  const items = cart?.items || [];
  const totals = cart?.totals;
  const totalUnits = cart?.itemCount || items.reduce((acc, item) => acc + item.quantity, 0);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-56 rounded-lg bg-neutral-200" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 h-72 rounded-2xl bg-white border border-neutral-200" />
          <div className="lg:col-span-4 h-64 rounded-2xl bg-white border border-neutral-200" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-lg mx-auto my-12 rounded-2xl border border-neutral-200 bg-white p-10 text-center space-y-5 shadow-2xs">
        <div className="w-14 h-14 mx-auto rounded-full bg-[#F5B817]/15 text-[#10264B] flex items-center justify-center">
          <svg
            className="w-7 h-7"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.75}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
            />
          </svg>
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-extrabold text-[#10264B] tracking-tight">
            Your Cart is Empty
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500">
            Explore our collection of men&apos;s shirts, t-shirts, trousers, and kids&apos; wear.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
          <Link
            href="/men"
            className="px-6 py-3 rounded-xl bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-xs font-extrabold uppercase tracking-wider transition-colors shadow-2xs"
          >
            Shop Men&apos;s Wear
          </Link>
          <Link
            href="/kids"
            className="px-6 py-3 rounded-xl bg-[#10264B] hover:bg-[#0B1B36] text-white text-xs font-extrabold uppercase tracking-wider transition-colors shadow-2xs"
          >
            Shop Kids&apos; Wear
          </Link>
        </div>
      </div>
    );
  }

  const shippingConfig = cart?.shippingConfig ?? DEFAULT_SHIPPING_SETTINGS;
  const hasFreeThreshold =
    shippingConfig.shippingEnabled &&
    shippingConfig.standardShippingPaise > 0 &&
    shippingConfig.freeShippingThresholdPaise > 0;
  const isComplimentaryStorewide =
    !shippingConfig.shippingEnabled || shippingConfig.standardShippingPaise <= 0;

  const baseMerchandisePaise = totals
    ? totals.subtotalPaise + totals.discountPaise
    : 0;
  const neededForFreeShipping =
    totals && hasFreeThreshold
      ? Math.max(0, shippingConfig.freeShippingThresholdPaise - totals.subtotalPaise)
      : 0;

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#10264B] tracking-tight">
          Your Cart{" "}
          <span className="font-medium text-neutral-500 text-lg sm:text-xl">
            ({totalUnits} {totalUnits === 1 ? "Item" : "Items"})
          </span>
        </h1>

        {isComplimentaryStorewide ? (
          <p className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1.5">
            <span>✓</span>
            <span>Complimentary Free Shipping on all orders</span>
          </p>
        ) : hasFreeThreshold && neededForFreeShipping > 0 ? (
          <p className="text-xs font-medium text-neutral-600">
            Add{" "}
            <strong className="font-bold text-[#10264B]">
              {formatCurrency(neededForFreeShipping)}
            </strong>{" "}
            more for <strong className="text-emerald-700">Free Shipping</strong>{" "}
            <span className="text-neutral-400">
              (Standard: {formatCurrency(shippingConfig.standardShippingPaise)})
            </span>
          </p>
        ) : hasFreeThreshold ? (
          <p className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1.5">
            <span>✓</span>
            <span>You qualify for Free Shipping</span>
          </p>
        ) : (
          <p className="text-xs font-medium text-neutral-600">
            Standard Shipping:{" "}
            <strong className="text-[#10264B]">
              {formatCurrency(shippingConfig.standardShippingPaise)}
            </strong>
          </p>
        )}
      </div>

      {/* Price Drift & Promotion Notices */}
      {cart?.notices && cart.notices.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-1.5">
          {cart.notices.map((notice, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 text-xs text-amber-900 font-medium"
            >
              <span className="shrink-0 mt-0.5">⚠️</span>
              <span>{notice}</span>
            </div>
          ))}
        </div>
      )}

      {/* Main 2-Column Full-Page Cart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start">
        {/* LEFT COLUMN: Cart Table + Continue Shopping Link (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-[0_2px_12px_rgba(16,38,75,0.03)] overflow-hidden">
            {/* Desktop Table Column Headers */}
            <div className="hidden sm:grid sm:grid-cols-12 items-center px-6 py-3.5 bg-[#F8FAFC] border-b border-neutral-200/80 text-xs font-bold text-[#10264B]">
              <div className="col-span-6">Product</div>
              <div className="col-span-2 text-center">Price</div>
              <div className="col-span-2 text-center">Quantity</div>
              <div className="col-span-2 text-right pr-8">Total</div>
            </div>

            {/* Cart Line Items */}
            <div className="divide-y divide-neutral-200/80">
              {items.map((item) => {
                const colorOption = item.options?.Color || item.options?.color;
                const itemHref = colorOption
                  ? `/product/${item.productSlug}?color=${encodeURIComponent(colorOption)}`
                  : `/product/${item.productSlug}`;
                const optionEntries = Object.entries(item.options || {});
                const hasUnitDiscount =
                  Boolean(item.basePricePaise && item.basePricePaise > item.pricePaise);

                return (
                  <div
                    key={item.variantId}
                    className="p-4 sm:px-6 sm:py-5 flex flex-col sm:grid sm:grid-cols-12 sm:items-center gap-4"
                  >
                    {/* Product Thumbnail + Meta */}
                    <div className="sm:col-span-6 flex items-center gap-4 min-w-0">
                      <Link
                        href={itemHref}
                        className="relative w-20 h-24 rounded-xl overflow-hidden bg-[#F4F5F7] border border-neutral-200/70 flex-shrink-0"
                      >
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.productName}
                            fill
                            unoptimized
                            sizes="80px"
                            className="object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-neutral-400">
                            IMG
                          </div>
                        )}
                      </Link>

                      <div className="min-w-0 space-y-1">
                        <Link
                          href={itemHref}
                          className="block text-sm sm:text-[15px] font-bold text-[#10264B] hover:text-[#D39B0A] transition-colors line-clamp-2 leading-snug"
                        >
                          {item.productName}
                        </Link>

                        {optionEntries.length > 0 && (
                          <p className="text-xs text-neutral-500 font-medium">
                            {optionEntries
                              .map(([k, v]) => `${k}: ${v}`)
                              .join("  |  ")}
                          </p>
                        )}

                        {item.badgeLabel && (
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-[#F5B817]/20 text-[#10264B]">
                            {item.badgeLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Unit Price */}
                    <div className="sm:col-span-2 flex sm:flex-col items-baseline sm:items-center justify-between sm:justify-center gap-1.5">
                      <span className="sm:hidden text-xs font-medium text-neutral-500">
                        Price
                      </span>
                      <div className="flex flex-col sm:items-center">
                        <span className="text-sm font-bold text-[#10264B]">
                          {formatCurrency(item.pricePaise)}
                        </span>
                        {hasUnitDiscount && item.basePricePaise && (
                          <span className="text-[11px] text-neutral-400 line-through">
                            {formatCurrency(item.basePricePaise)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quantity Stepper */}
                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-center">
                      <span className="sm:hidden text-xs font-medium text-neutral-500">
                        Quantity
                      </span>
                      <div className="inline-flex items-center rounded-lg border border-neutral-300 bg-white h-9">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.productName}`}
                          className="w-8 h-full flex items-center justify-center text-neutral-500 hover:text-[#10264B] cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-8 text-center text-xs sm:text-sm font-bold text-[#10264B] tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          disabled={
                            typeof item.stockAvailable === "number" &&
                            item.stockAvailable > 0 &&
                            item.quantity >= item.stockAvailable
                          }
                          aria-label={`Increase quantity of ${item.productName}`}
                          className="w-8 h-full flex items-center justify-center text-neutral-500 hover:text-[#10264B] disabled:opacity-35 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Line Total + Trash Remove Icon */}
                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-neutral-100">
                      <span className="sm:hidden text-xs font-medium text-neutral-500">
                        Total
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-sm sm:text-[15px] font-extrabold text-[#10264B]">
                          {formatCurrency(item.lineTotalPaise)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId)}
                          aria-label={`Remove ${item.productName} from cart`}
                          title="Remove item"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <svg
                            className="w-[18px] h-[18px]"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={1.75}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
                            />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Left: Continue Shopping */}
          <div>
            <Link
              href="/men"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#10264B] hover:text-[#D39B0A] transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
                />
              </svg>
              <span>Continue Shopping</span>
            </Link>
          </div>
        </div>

        {/* RIGHT COLUMN: Order Summary Card + Primary Checkout CTA (4 cols) */}
        {totals && (
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-32">
            <div className="rounded-2xl border border-neutral-200/90 bg-white p-6 shadow-[0_2px_12px_rgba(16,38,75,0.03)] space-y-4">
              <h2 className="text-base sm:text-lg font-extrabold text-[#10264B] pb-3 border-b border-neutral-100">
                Order Summary
              </h2>

              <div className="space-y-3 text-xs sm:text-sm text-neutral-600">
                <div className="flex justify-between items-center">
                  <span>
                    Subtotal ({totalUnits} {totalUnits === 1 ? "Item" : "Items"})
                  </span>
                  <span className="font-bold text-[#10264B]">
                    {formatCurrency(baseMerchandisePaise)}
                  </span>
                </div>

                {totals.discountPaise > 0 && (
                  <div className="flex justify-between items-center">
                    <span>Discount</span>
                    <span className="font-bold text-emerald-600">
                      -{formatCurrency(totals.discountPaise)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <span>Shipping</span>
                  <span
                    className={`font-bold ${
                      totals.shippingPaise === 0 ? "text-emerald-600" : "text-[#10264B]"
                    }`}
                  >
                    {totals.shippingPaise === 0
                      ? "Free"
                      : formatCurrency(totals.shippingPaise)}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span>Estimated GST (5%)</span>
                  <span className="font-semibold text-[#10264B]">
                    {formatCurrency(totals.taxPaise)}
                  </span>
                </div>

                <div className="flex justify-between items-center text-base sm:text-lg font-extrabold text-[#10264B] pt-3.5 border-t border-neutral-200">
                  <span>Total</span>
                  <span>{formatCurrency(totals.totalPaise)}</span>
                </div>
              </div>

              {/* Shipping Charge Details Breakdown */}
              <div className="rounded-xl bg-[#F8FAFC] border border-neutral-200/80 p-3.5 space-y-1.5 text-[11px] text-neutral-600">
                <p className="font-bold uppercase tracking-wider text-[10px] text-[#10264B]">
                  Shipping Charge Details
                </p>
                {isComplimentaryStorewide ? (
                  <p>
                    <strong className="text-emerald-700">Complimentary Shipping:</strong>{" "}
                    Free standard delivery applied to every order.
                  </p>
                ) : (
                  <p>
                    Standard delivery is{" "}
                    <strong className="text-[#10264B]">
                      {formatCurrency(shippingConfig.standardShippingPaise)}
                    </strong>
                    {hasFreeThreshold
                      ? `, and Free on orders of ${formatCurrency(
                          shippingConfig.freeShippingThresholdPaise,
                        )} or above.`
                      : "."}
                  </p>
                )}
                {shippingConfig.expressShippingEnabled && (
                  <p>
                    Express priority delivery available at checkout:{" "}
                    <strong className="text-[#10264B]">
                      {formatCurrency(shippingConfig.expressShippingPaise)}
                    </strong>{" "}
                    ({shippingConfig.expressDeliveryText})
                  </p>
                )}
                <p className="text-neutral-500">
                  Est. Delivery: <strong className="text-[#10264B]">{shippingConfig.estimatedDeliveryText}</strong>
                </p>
                {shippingConfig.shippingPolicyNote && (
                  <p className="text-neutral-500 leading-relaxed">
                    {shippingConfig.shippingPolicyNote}
                  </p>
                )}
              </div>
            </div>

            <Link
              href="/checkout"
              className="w-full h-12 rounded-xl bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-xs sm:text-sm font-extrabold tracking-wide shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 active:scale-[0.99]"
            >
              <span>Proceed to Checkout</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
