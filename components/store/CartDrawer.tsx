"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "./CartContext";
import { formatCurrency } from "@/lib/currency";
import { PriceTag } from "@/components/product/PriceTag";
import { DEFAULT_SHIPPING_SETTINGS } from "@/lib/shipping";

export function CartDrawer() {
  const { cart, isDrawerOpen, closeCart, updateQuantity, removeFromCart, isLoading } =
    useCart();

  if (!isDrawerOpen) return null;

  const items = cart?.items || [];
  const totals = cart?.totals;
  const subtotal = totals?.subtotalPaise || 0;
  const shippingConfig = cart?.shippingConfig ?? DEFAULT_SHIPPING_SETTINGS;
  const hasThreshold =
    shippingConfig.shippingEnabled &&
    shippingConfig.standardShippingPaise > 0 &&
    shippingConfig.freeShippingThresholdPaise > 0;
  const neededForFreeShipping = hasThreshold
    ? Math.max(0, shippingConfig.freeShippingThresholdPaise - subtotal)
    : 0;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={closeCart}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#F8FAFC] shadow-2xl flex flex-col border-l border-neutral-200 font-sans">
          {/* Header */}
          <div className="px-6 py-5 border-b border-neutral-200 bg-white flex items-center justify-between">
            <div>
              <h2 className="text-base font-sans font-extrabold uppercase tracking-wider text-[#10264B]">
                Your Shopping Cart
              </h2>
              <span className="text-[11px] text-neutral-500 font-medium">
                {items.length} {items.length === 1 ? "design" : "designs"}
              </span>
            </div>
            <button
              onClick={closeCart}
              className="p-1.5 text-neutral-400 hover:text-[#10264B] text-xl cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Shipping Progress Banner */}
          <div className="bg-[#10264B]/5 px-6 py-2.5 border-b border-neutral-200 text-xs text-[#10264B]">
            {neededForFreeShipping > 0 ? (
              <p>
                Add <strong className="font-bold">{formatCurrency(neededForFreeShipping)}</strong> more for <strong className="text-emerald-700">Free Shipping</strong>
              </p>
            ) : (
              <p className="text-emerald-700 font-semibold flex items-center gap-1.5">
                <span>✓</span> You qualify for Free Shipping!
              </p>
            )}
          </div>

          {/* Price Drift & Promotion Notices */}
          {cart?.notices && cart.notices.length > 0 && (
            <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 space-y-1">
              {cart.notices.map((notice, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-amber-900 font-medium">
                  <span className="shrink-0 mt-0.5">⚠️</span>
                  <span>{notice}</span>
                </div>
              ))}
            </div>
          )}

          {/* Cart Item List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {isLoading && (
              <div className="text-center py-16 text-neutral-400 text-xs">
                Synchronizing bag...
              </div>
            )}

            {!isLoading && items.length === 0 && (
              <div className="text-center py-24 space-y-4">
                <span className="text-3xl">🛍️</span>
                <p className="font-sans text-base font-bold text-[#10264B]">
                  Your shopping cart is empty
                </p>
                <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                  Explore our latest men&apos;s apparel and joyful kids&apos; wear.
                </p>
                <button
                  type="button"
                  onClick={closeCart}
                  className="inline-block px-6 py-2.5 rounded-full bg-[#10264B] text-white hover:bg-[#0B1B36] text-xs font-bold uppercase tracking-widest transition-all shadow-md active:scale-[0.98]"
                >
                  Start Exploring
                </button>
              </div>
            )}

            {!isLoading &&
              items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex gap-4 p-3.5 rounded-2xl bg-white border border-neutral-200 text-xs shadow-2xs"
                >
                  <div className="relative h-20 w-16 flex-shrink-0 overflow-hidden rounded-xl bg-[#F4F5F7] border border-neutral-200">
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.productName}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-neutral-400">
                        IMG
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start">
                        <Link
                          href={`/product/${item.productSlug}`}
                          onClick={closeCart}
                          className="font-semibold text-neutral-900 hover:underline line-clamp-1 text-xs"
                        >
                          {item.productName}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId)}
                          className="text-neutral-400 hover:text-red-600 text-sm ml-2"
                          title="Remove item"
                        >
                          ✕
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1 mt-1 text-[11px] text-neutral-500 font-mono">
                        {item.options &&
                          Object.entries(item.options).map(([k, v]) => (
                            <span key={k} className="bg-neutral-100 px-1.5 py-0.5 rounded">
                              {k}: {v}
                            </span>
                          ))}
                      </div>

                      {item.badgeLabel && (
                        <div className="mt-1">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider uppercase bg-[#F5B817]/20 text-[#10264B]">
                            {item.badgeLabel}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      {/* Quantity Stepper */}
                      <div className="flex items-center rounded-lg border border-neutral-200 bg-[#F8FAFC] px-2 py-0.5 text-xs font-semibold text-[#10264B]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          className="px-1 text-neutral-400 hover:text-[#10264B]"
                        >
                          −
                        </button>
                        <span className="px-2 font-mono text-[11px]">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          className="px-1 text-neutral-400 hover:text-[#10264B]"
                        >
                          +
                        </button>
                      </div>

                      {/* Line Price with PriceTag */}
                      <PriceTag
                        finalPricePaise={item.lineTotalPaise}
                        compareAtPricePaise={
                          item.basePricePaise && item.basePricePaise > item.pricePaise
                            ? item.basePricePaise * item.quantity
                            : item.compareAtPricePaise
                              ? item.compareAtPricePaise * item.quantity
                              : undefined
                        }
                        size="xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
          </div>

          {/* Footer Checkout Summary */}
          {items.length > 0 && totals && (
            <div className="border-t border-neutral-200 bg-white p-6 space-y-4 text-xs">
              <div className="space-y-1.5 text-neutral-600">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#10264B]">
                    {formatCurrency(totals.subtotalPaise)}
                  </span>
                </div>
                {totals.discountPaise > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Promotional Savings</span>
                    <span>-{formatCurrency(totals.discountPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span className="font-semibold text-[#10264B]">
                    {totals.shippingPaise === 0 ? "Complimentary" : formatCurrency(totals.shippingPaise)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5% Included)</span>
                  <span className="font-semibold text-[#10264B]">
                    {formatCurrency(totals.taxPaise)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-[#10264B] pt-2 border-t border-neutral-200">
                  <span>Total Payable</span>
                  <span>{formatCurrency(totals.totalPaise)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Link
                  href="/checkout"
                  onClick={closeCart}
                  className="w-full py-3.5 rounded-xl bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] font-sans font-extrabold uppercase tracking-[0.16em] text-xs shadow-md transition-all text-center flex items-center justify-center active:scale-[0.99]"
                >
                  Proceed to Checkout
                </Link>
                <button
                  type="button"
                  onClick={closeCart}
                  className="w-full py-2.5 text-center text-[#10264B]/70 hover:text-[#10264B] text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

