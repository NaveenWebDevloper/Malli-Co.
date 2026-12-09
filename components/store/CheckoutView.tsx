"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "./CartContext";
import { formatCurrency } from "@/lib/currency";
import {
  DEFAULT_SHIPPING_SETTINGS,
  computeShippingPaise,
} from "@/lib/shipping";
import { cn } from "@/lib/utils";

const INDIAN_STATES = [
  "Telangana",
  "Andhra Pradesh",
  "Karnataka",
  "Maharashtra",
  "Tamil Nadu",
  "Delhi",
  "Gujarat",
  "Kerala",
  "West Bengal",
  "Rajasthan",
  "Uttar Pradesh",
  "Punjab",
  "Haryana",
  "Madhya Pradesh",
  "Goa",
];

export interface CheckoutCustomerAddress {
  name: string;
  phone: string;
  street: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  isDefault?: boolean;
}

export interface CheckoutCustomer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  addresses?: CheckoutCustomerAddress[];
}

export interface CheckoutViewProps {
  initialCustomer?: CheckoutCustomer | null;
}

export function CheckoutView({ initialCustomer }: CheckoutViewProps = {}) {
  const router = useRouter();
  const { cart, refreshCart } = useCart();

  const [savedAddresses, setSavedAddresses] = useState<CheckoutCustomerAddress[]>(
    initialCustomer?.addresses || [],
  );

  // Default to index 0 if saved addresses exist, otherwise "new"
  const [selectedAddressIndex, setSelectedAddressIndex] = useState<number | "new">(
    initialCustomer?.addresses && initialCustomer.addresses.length > 0 ? 0 : "new",
  );

  const defaultAddress =
    initialCustomer?.addresses?.find((a) => a.isDefault) ||
    initialCustomer?.addresses?.[0];

  const [formData, setFormData] = useState({
    name: defaultAddress?.name || initialCustomer?.name || "",
    phone: defaultAddress?.phone || initialCustomer?.phone || "",
    email: initialCustomer?.email || "",
    street: defaultAddress?.street || "",
    landmark: defaultAddress?.landmark || "",
    city: defaultAddress?.city || "",
    state: defaultAddress?.state || "Telangana",
    postalCode: defaultAddress?.postalCode || "",
  });

  const [saveAddress, setSaveAddress] = useState(true);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Manual UPI and payment gateway settings
  const [paymentSettings, setPaymentSettings] = useState<{
    manualUpiEnabled: boolean;
    storeUpiId: string;
    storeUpiName: string;
    storeUpiQrImage: string;
    storeUpiInstructions: string;
    razorpayAvailable: boolean;
    razorpayMode?: "TEST" | "LIVE" | "UNCONFIGURED";
  } | null>(null);

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<
    "MANUAL_UPI" | "RAZORPAY"
  >("RAZORPAY");
  const [selectedShippingMethod, setSelectedShippingMethod] = useState<
    "STANDARD" | "EXPRESS"
  >("STANDARD");

  const [pendingRazorpayOrder, setPendingRazorpayOrder] = useState<{
    orderNumber: string;
    razorpayOrderId: string;
    amountPaise: number;
    keyId: string;
    customer?: { name?: string; email?: string; phone?: string };
  } | null>(null);

  // Promo / Coupon state (server-validated via /api/checkout/validate-coupon)
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    title: string;
    discountPaise: number;
    updatedTotals: {
      subtotalPaise: number;
      couponDiscountPaise: number;
      shippingPaise: number;
      taxPaise: number;
      totalPaise: number;
    };
  } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    async function loadPaymentSettings() {
      try {
        const res = await fetch("/api/checkout/payment-settings");
        if (res.ok) {
          const data = await res.json();
          if (data.settings) {
            setPaymentSettings(data.settings);
            if (data.settings.razorpayAvailable) {
              setSelectedPaymentMethod("RAZORPAY");
            } else if (data.settings.manualUpiEnabled) {
              setSelectedPaymentMethod("MANUAL_UPI");
            }
          }
        }
      } catch (err) {
        console.warn("Could not load checkout payment settings:", err);
      }
    }
    loadPaymentSettings();
  }, []);

  const items = cart?.items || [];
  const totals = cart?.totals;
  const shippingConfig = cart?.shippingConfig ?? DEFAULT_SHIPPING_SETTINGS;
  const effectiveShippingMethod: "STANDARD" | "EXPRESS" =
    selectedShippingMethod === "EXPRESS" && shippingConfig.expressShippingEnabled
      ? "EXPRESS"
      : "STANDARD";
  const payableMerchandisePaise = appliedCoupon?.updatedTotals
    ? appliedCoupon.updatedTotals.subtotalPaise
    : totals?.subtotalPaise ?? 0;
  const computedShippingPaise = computeShippingPaise(
    payableMerchandisePaise,
    shippingConfig,
    effectiveShippingMethod,
  );
  const effectiveTaxPaise = appliedCoupon?.updatedTotals
    ? appliedCoupon.updatedTotals.taxPaise
    : totals?.taxPaise ?? 0;

  const effectiveTotals = totals
    ? {
        subtotalPaise: payableMerchandisePaise,
        shippingPaise: computedShippingPaise,
        taxPaise: effectiveTaxPaise,
        discountPaise:
          (totals?.discountPaise || 0) +
          (appliedCoupon?.updatedTotals?.couponDiscountPaise || 0),
        couponDiscountPaise:
          appliedCoupon?.updatedTotals?.couponDiscountPaise || 0,
        totalPaise:
          payableMerchandisePaise + computedShippingPaise + effectiveTaxPaise,
      }
    : undefined;

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) {
      setCouponFeedback({ type: "error", text: "Please enter a promo code." });
      return;
    }

    setCouponLoading(true);
    setCouponFeedback(null);

    try {
      const res = await fetch("/api/checkout/validate-coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: clean,
          shippingMethod: effectiveShippingMethod,
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setCouponFeedback({
          type: "error",
          text: data.error || "Invalid or expired promo code.",
        });
        return;
      }

      setAppliedCoupon({
        code: data.coupon.code,
        title: data.coupon.title,
        discountPaise: data.discountPaise,
        updatedTotals: data.updatedTotals,
      });
      setCouponFeedback({
        type: "success",
        text: data.message || `Applied ${data.coupon.code}!`,
      });
    } catch {
      setCouponFeedback({
        type: "error",
        text: "Could not verify promo code. Please try again.",
      });
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponFeedback(null);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const selectSavedAddress = (index: number) => {
    setSelectedAddressIndex(index);
    const addr = savedAddresses[index];
    if (addr) {
      setFormData({
        name: addr.name || initialCustomer?.name || "",
        phone: addr.phone || initialCustomer?.phone || "",
        email: initialCustomer?.email || "",
        street: addr.street || "",
        landmark: addr.landmark || "",
        city: addr.city || "",
        state: addr.state || "Telangana",
        postalCode: addr.postalCode || "",
      });
      setSaveSuccessMsg(null);
    }
  };

  const switchToNewAddress = () => {
    setSelectedAddressIndex("new");
    setFormData({
      name: initialCustomer?.name || "",
      phone: initialCustomer?.phone || "",
      email: initialCustomer?.email || "",
      street: "",
      landmark: "",
      city: "",
      state: "Telangana",
      postalCode: "",
    });
    setSaveSuccessMsg(null);
  };

  // Immediate "Save Address Now" button handler
  const handleSaveAddressDirectly = async () => {
    if (!formData.name || !formData.phone || !formData.street || !formData.city || !formData.postalCode) {
      setErrorMessage("Please complete all required address fields before saving.");
      return;
    }

    setIsSavingAddress(true);
    setErrorMessage(null);
    setSaveSuccessMsg(null);

    try {
      const res = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          street: formData.street.trim(),
          landmark: formData.landmark.trim(),
          city: formData.city.trim(),
          state: formData.state.trim(),
          postalCode: formData.postalCode.trim(),
          country: "IN",
          isDefault: savedAddresses.length === 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save address to account");
      }

      setSavedAddresses(data.addresses || []);
      setSaveSuccessMsg("✓ Address saved to your account!");
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to save address");
    } finally {
      setIsSavingAddress(false);
    }
  };

  const openRazorpayModal = async (pending: {
    orderNumber: string;
    razorpayOrderId: string;
    amountPaise: number;
    keyId: string;
    customer?: { name?: string; email?: string; phone?: string };
  }) => {
    const { orderNumber, razorpayOrderId, amountPaise, keyId, customer } = pending;

    const loadRazorpayScript = async (): Promise<boolean> => {
      if (typeof (window as unknown as { Razorpay?: unknown }).Razorpay !== "undefined") {
        return true;
      }
      return new Promise((resolve) => {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
      });
    };

    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded) {
      throw new Error(
        "Could not load secure Razorpay payment gateway. Please check your internet connection and try again.",
      );
    }

    const prefillData: Record<string, string> = {};
    if (customer?.name?.trim()) {
      prefillData.name = customer.name.trim();
    }
    if (customer?.email?.trim()) {
      prefillData.email = customer.email.trim();
    }
    const contactDigits = (customer?.phone || "").replace(/\D/g, "").slice(-10);
    if (contactDigits.length === 10) {
      prefillData.contact = contactDigits;
    }

    const options = {
      key: keyId,
      amount: amountPaise,
      currency: "INR",
      name: "Malli & Co.",
      description: `Order #${orderNumber}`,
      order_id: razorpayOrderId,
      prefill: prefillData,
      theme: {
        color: "#10264B",
      },
      retry: {
        enabled: true,
      },
      modal: {
        ondismiss: () => {
          setIsSubmitting(false);
          setErrorMessage(
            `Payment was cancelled or left incomplete. Your items are held for 15 minutes under Order #${orderNumber}.`,
          );
        },
      },
      handler: async function (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) {
        try {
          // Verify payment signature server-side (Rule 1 & Rule 3)
          const verifyRes = await fetch("/api/checkout/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              orderNumber,
            }),
          });

          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            throw new Error(
              verifyData.error || "Payment signature verification failed.",
            );
          }

          setPendingRazorpayOrder(null);
          await refreshCart();
          router.push(`/order/confirmed/${encodeURIComponent(orderNumber)}`);
        } catch (verifyErr) {
          setIsSubmitting(false);
          setErrorMessage(
            verifyErr instanceof Error
              ? verifyErr.message
              : "Payment verification failed. Please contact concierge support.",
          );
        }
      },
    };

    type RazorpayInstance = {
      open: () => void;
      on: (
        event: string,
        handler: (resp: { error?: { description?: string } }) => void,
      ) => void;
    };

    const RazorpayConstructor = (
      window as unknown as {
        Razorpay: new (opts: typeof options) => RazorpayInstance;
      }
    ).Razorpay;

    const rzp = new RazorpayConstructor(options);

    rzp.on("payment.failed", function (resp) {
      setIsSubmitting(false);
      setErrorMessage(
        resp.error?.description ||
          "Payment failed at bank gateway. Please try another card or UPI method.",
      );
    });

    rzp.open();
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // If an order was already reserved on Razorpay and dismissed, reopen directly without re-ordering
    if (pendingRazorpayOrder && selectedPaymentMethod === "RAZORPAY") {
      setIsSubmitting(true);
      setErrorMessage(null);
      try {
        await openRazorpayModal(pendingRazorpayOrder);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to reopen payment gateway",
        );
        setIsSubmitting(false);
      }
      return;
    }

    if (items.length === 0) {
      setErrorMessage("Your bag is empty. Please add items before checking out.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // 1. Create Order on Server with server-side price, authentication, and stock validation (Rule 1 & Rule 3)
      const sanitizedPhone = formData.phone.replace(/[\s\-\(\)\.]/g, "");
      const cleanPhone10 = sanitizedPhone.slice(-10);

      const res = await fetch("/api/checkout/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          shippingAddress: {
            ...formData,
            name: formData.name.trim(),
            email: formData.email.trim(),
            phone: cleanPhone10 || formData.phone.trim(),
            street: formData.street.trim(),
            city: formData.city.trim(),
            state: formData.state.trim(),
            postalCode: formData.postalCode.trim().replace(/\s+/g, ""),
          },
          paymentMethod: selectedPaymentMethod,
          shippingMethod: effectiveShippingMethod,
          ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
          saveAddress: saveAddress,
        }),
      });

      const orderData = await res.json();
      if (!res.ok) {
        let errorMsg = orderData.error || "Order creation failed";
        if (orderData.details) {
          const detailStrings: string[] = [];
          for (const [field, msgs] of Object.entries(orderData.details)) {
            if (Array.isArray(msgs) && msgs.length > 0) {
              detailStrings.push(`${field}: ${msgs.join(", ")}`);
            }
          }
          if (detailStrings.length > 0) {
            errorMsg = `${errorMsg} (${detailStrings.join("; ")})`;
          }
        }
        throw new Error(errorMsg);
      }

      // If Manual UPI, navigate directly to the dedicated full-screen Payment Page
      if (orderData.paymentMethod === "MANUAL_UPI") {
        await refreshCart();
        router.push(
          `/checkout/payment/${encodeURIComponent(orderData.orderNumber)}`,
        );
        return;
      }

      const pendingOrder = {
        orderNumber: orderData.orderNumber,
        razorpayOrderId: orderData.razorpayOrderId,
        amountPaise: orderData.amountPaise,
        keyId: orderData.keyId,
        customer: orderData.customer,
      };
      setPendingRazorpayOrder(pendingOrder);
      await refreshCart();
      await openRazorpayModal(pendingOrder);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to process checkout",
      );
      setIsSubmitting(false);
    }
  };

  if (!initialCustomer) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-6 font-sans">
        <div className="w-16 h-16 mx-auto rounded-full bg-[#F5B817]/20 flex items-center justify-center text-2xl">
          🔒
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-sans font-extrabold text-[#10264B]">
            Account Required for Checkout
          </h1>
          <p className="text-xs text-neutral-600 leading-relaxed">
            To ensure secure transaction records, order tracking, and delivery updates, please sign in or create an account to proceed.
          </p>
        </div>
        <Link
          href="/login?callbackUrl=/checkout"
          className="inline-block w-full py-3.5 rounded-full bg-[#10264B] text-white text-xs font-bold uppercase tracking-widest hover:bg-[#0B1B36] transition-colors shadow-md"
        >
          Sign In or Create Account
        </Link>
      </div>
    );
  }

  if (!cart && items.length === 0 && !pendingRazorpayOrder) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4 font-sans">
        <h1 className="text-2xl font-sans font-extrabold text-[#10264B]">
          Your Shopping Cart is Empty
        </h1>
        <p className="text-xs text-neutral-500">
          Add essentials to your cart to proceed with secure checkout.
        </p>
        <Link
          href="/men"
          className="inline-block px-6 py-3 rounded-full bg-[#10264B] hover:bg-[#0B1B36] text-white text-xs font-bold uppercase tracking-widest"
        >
          Explore Collection
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 font-sans">
      <div className="mb-8 pb-4 border-b border-neutral-200">
        <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#F5B817]">
          Express Checkout
        </span>
        <h1 className="text-2xl sm:text-3xl font-sans font-black uppercase tracking-tight text-[#10264B] mt-1">
          Delivery & Payment
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left Column: Delivery Address Form (7 cols) */}
        <div className="lg:col-span-7">
          <form onSubmit={handleCheckoutSubmit} className="space-y-6">
            {errorMessage && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 space-y-2.5">
                <p className="font-medium">{errorMessage}</p>
                {pendingRazorpayOrder && (
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsSubmitting(true);
                        setErrorMessage(null);
                        void openRazorpayModal(pendingRazorpayOrder).catch((err) => {
                          setErrorMessage(
                            err instanceof Error
                              ? err.message
                              : "Could not reopen Razorpay.",
                          );
                          setIsSubmitting(false);
                        });
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#10264B] text-white font-bold uppercase tracking-wider text-[10px] hover:bg-[#0B1B36] cursor-pointer"
                    >
                      Retry Razorpay Payment
                    </button>
                    <Link
                      href={`/order/confirmed/${encodeURIComponent(
                        pendingRazorpayOrder.orderNumber,
                      )}`}
                      className="px-3.5 py-1.5 rounded-lg border border-red-300 bg-white text-red-800 font-bold uppercase tracking-wider text-[10px] hover:bg-red-100"
                    >
                      View Order #{pendingRazorpayOrder.orderNumber} →
                    </Link>
                  </div>
                )}
              </div>
            )}

            {/* Account Status Badge */}
            <div className="p-3.5 rounded-xl border border-neutral-200 bg-white flex items-center justify-between text-xs shadow-2xs">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#10264B] text-[#F5B817] flex items-center justify-center text-[10px] font-bold">
                  ✓
                </span>
                <div>
                  <span className="text-neutral-500 text-[10px] uppercase font-bold tracking-wider block">
                    Signed-In Client Account
                  </span>
                  <span className="font-semibold text-[#10264B]">
                    {initialCustomer.name} ({initialCustomer.email})
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Verified
              </span>
            </div>

            {/* Contact & Destination */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  1. Delivery Destination &amp; Billing Details
                </h2>
                {saveSuccessMsg && (
                  <span className="text-xs font-bold text-emerald-700 animate-pulse">
                    {saveSuccessMsg}
                  </span>
                )}
              </div>

              {/* Saved Addresses Selector (if user has saved addresses) */}
              {savedAddresses.length > 0 && (
                <div className="space-y-3 pb-4 border-b border-neutral-200">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                    Saved Addresses ({savedAddresses.length})
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {savedAddresses.map((addr, idx) => {
                      const isSelected = selectedAddressIndex === idx;
                      return (
                        <div
                          key={idx}
                          role="button"
                          tabIndex={0}
                          onClick={() => selectSavedAddress(idx)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              selectSavedAddress(idx);
                            }
                          }}
                          className={cn(
                            "p-3.5 rounded-xl border cursor-pointer transition-all text-xs relative text-left",
                            isSelected
                              ? "border-[#10264B] bg-[#F8FAFC] ring-1 ring-[#10264B] shadow-sm"
                              : "border-neutral-200 bg-white hover:border-[#10264B]/40"
                          )}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-[#10264B]">{addr.name}</span>
                            {addr.isDefault && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#F5B817]/20 text-[#10264B]">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-neutral-600 line-clamp-2">
                            {addr.street}
                            {addr.landmark ? `, ${addr.landmark}` : ""}, {addr.city},{" "}
                            {addr.state} - {addr.postalCode}
                          </p>
                          <p className="text-neutral-500 font-mono text-[11px] mt-1">
                            📱 {addr.phone}
                          </p>
                        </div>
                      );
                    })}

                    <div
                      role="button"
                      tabIndex={0}
                      onClick={switchToNewAddress}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          switchToNewAddress();
                        }
                      }}
                      className={cn(
                        "p-3.5 rounded-xl border border-dashed cursor-pointer transition-all text-xs flex flex-col items-center justify-center text-center gap-1 min-h-[90px]",
                        selectedAddressIndex === "new"
                          ? "border-[#10264B] bg-[#F8FAFC] ring-1 ring-[#10264B]"
                          : "border-neutral-300 bg-white hover:border-[#10264B] text-neutral-600"
                      )}
                    >
                      <span className="text-sm font-bold text-[#F5B817]">+</span>
                      <span className="font-semibold text-[#10264B]">
                        Enter a New Address
                      </span>
                      <span className="text-[10px] text-neutral-400">
                        Fill in details below
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Address Form Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    placeholder="e.g. Vikramaditya Rao"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs text-[#10264B] focus:border-[#10264B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    required
                    placeholder="10-digit mobile number"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs text-[#10264B] focus:border-[#10264B] focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Email Address (for order tracking &amp; invoice){" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="vikram@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs text-[#10264B] focus:border-[#10264B] focus:outline-none bg-neutral-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Street Address &amp; House / Flat No.{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="street"
                  required
                  placeholder="Near Vikas Pre School, Govt High School Road, Mallampet"
                  value={formData.street}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs text-[#10264B] focus:border-[#10264B] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Landmark
                  </label>
                  <input
                    type="text"
                    name="landmark"
                    placeholder="Near Metro Station"
                    value={formData.landmark}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs text-[#10264B] focus:border-[#10264B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    City <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="city"
                    required
                    placeholder="Hyderabad"
                    value={formData.city}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs text-[#10264B] focus:border-[#10264B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    PIN Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="postalCode"
                    required
                    maxLength={6}
                    placeholder="500090"
                    value={formData.postalCode}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs text-[#10264B] focus:border-[#10264B] focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  State <span className="text-red-500">*</span>
                </label>
                <select
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs text-[#10264B] focus:border-[#10264B] focus:outline-none font-medium"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Option to Save Billing Address */}
              <div className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(e) => setSaveAddress(e.target.checked)}
                    className="w-4 h-4 rounded text-[#10264B] accent-[#10264B] border-neutral-300 cursor-pointer"
                  />
                  <span className="text-xs font-medium text-neutral-800">
                    Save this billing address to my account for future orders
                  </span>
                </label>

                <button
                  type="button"
                  onClick={handleSaveAddressDirectly}
                  disabled={isSavingAddress}
                  className="text-[11px] font-bold uppercase tracking-wider text-[#10264B] hover:text-[#D39B0A] transition-colors self-start sm:self-auto"
                >
                  {isSavingAddress ? "Saving..." : saveSuccessMsg || "Save Address Now"}
                </button>
              </div>
            </div>

            {/* Delivery Speed Tier */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                2. Delivery Speed &amp; Shipping Details
              </h2>

              <div className="space-y-3">
                {/* Standard Shipping */}
                <div
                  onClick={() => setSelectedShippingMethod("STANDARD")}
                  className={cn(
                    "p-4 rounded-xl border cursor-pointer transition-all flex items-start justify-between gap-3",
                    effectiveShippingMethod === "STANDARD"
                      ? "border-[#10264B] bg-[#F8FAFC] shadow-sm"
                      : "border-neutral-200 hover:border-[#10264B]/40 bg-white",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "w-4 h-4 rounded-full mt-0.5 flex items-center justify-center text-[9px] font-bold transition-colors",
                        effectiveShippingMethod === "STANDARD"
                          ? "bg-[#10264B] text-[#F5B817]"
                          : "border border-neutral-300 bg-white",
                      )}
                    >
                      {effectiveShippingMethod === "STANDARD" ? "✓" : ""}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#10264B]">
                        Standard Delivery
                      </p>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {shippingConfig.estimatedDeliveryText}
                        {shippingConfig.shippingEnabled &&
                        shippingConfig.standardShippingPaise > 0 &&
                        shippingConfig.freeShippingThresholdPaise > 0
                          ? ` • Free at ${formatCurrency(
                              shippingConfig.freeShippingThresholdPaise,
                            )}+`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-[#10264B] flex-shrink-0">
                    {computeShippingPaise(
                      payableMerchandisePaise,
                      shippingConfig,
                      "STANDARD",
                    ) === 0 ? (
                      <span className="text-emerald-700">Free</span>
                    ) : (
                      formatCurrency(
                        computeShippingPaise(
                          payableMerchandisePaise,
                          shippingConfig,
                          "STANDARD",
                        ),
                      )
                    )}
                  </span>
                </div>

                {/* Express Shipping Option */}
                {shippingConfig.expressShippingEnabled && (
                  <div
                    onClick={() => setSelectedShippingMethod("EXPRESS")}
                    className={cn(
                      "p-4 rounded-xl border cursor-pointer transition-all flex items-start justify-between gap-3",
                      effectiveShippingMethod === "EXPRESS"
                        ? "border-[#10264B] bg-[#F8FAFC] shadow-sm"
                        : "border-neutral-200 hover:border-[#10264B]/40 bg-white",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "w-4 h-4 rounded-full mt-0.5 flex items-center justify-center text-[9px] font-bold transition-colors",
                          effectiveShippingMethod === "EXPRESS"
                            ? "bg-[#10264B] text-[#F5B817]"
                            : "border border-neutral-300 bg-white",
                        )}
                      >
                        {effectiveShippingMethod === "EXPRESS" ? "✓" : ""}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-[#10264B]">
                            Express Priority Delivery
                          </p>
                          <span className="text-[9px] font-bold uppercase tracking-wider bg-[#F5B817]/25 text-[#10264B] px-2 py-0.5 rounded">
                            Fastest
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          {shippingConfig.expressDeliveryText}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-[#10264B] flex-shrink-0">
                      {shippingConfig.expressShippingPaise === 0 ? (
                        <span className="text-emerald-700">Free</span>
                      ) : (
                        formatCurrency(shippingConfig.expressShippingPaise)
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Payment Method */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                3. Select Payment Method
              </h2>

              <div className="space-y-3">
                {/* Razorpay Primary Payment Gateway */}
                {paymentSettings?.razorpayAvailable && (
                  <div
                    onClick={() => setSelectedPaymentMethod("RAZORPAY")}
                    className={cn(
                      "p-4 rounded-xl border cursor-pointer transition-all flex items-start justify-between",
                      selectedPaymentMethod === "RAZORPAY"
                        ? "border-[#10264B] bg-[#F8FAFC] shadow-sm"
                        : "border-neutral-200 hover:border-[#10264B]/40 bg-white",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "w-4 h-4 rounded-full mt-0.5 flex items-center justify-center text-[9px] font-bold transition-colors",
                          selectedPaymentMethod === "RAZORPAY"
                            ? "bg-[#10264B] text-[#F5B817]"
                            : "border border-neutral-300 bg-white",
                        )}
                      >
                        {selectedPaymentMethod === "RAZORPAY" ? "✓" : ""}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-bold text-[#10264B]">
                            Razorpay Payment Gateway (UPI, Cards &amp; NetBanking)
                          </p>
                          <span className="text-[9px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200">
                            Recommended
                          </span>
                          {paymentSettings.razorpayMode === "TEST" && (
                            <span className="text-[9px] font-bold uppercase tracking-wider bg-[#F5B817]/20 text-[#10264B] px-2 py-0.5 rounded border border-[#F5B817]/50">
                              Test Mode
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          Instant verified checkout via GPay, PhonePe, UPI, Visa/Mastercard, RuPay, and NetBanking.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Manual UPI Option */}
                {paymentSettings?.manualUpiEnabled !== false && (
                  <div
                    onClick={() => setSelectedPaymentMethod("MANUAL_UPI")}
                    className={cn(
                      "p-4 rounded-xl border cursor-pointer transition-all flex items-start justify-between",
                      selectedPaymentMethod === "MANUAL_UPI"
                        ? "border-[#10264B] bg-[#F8FAFC] shadow-sm"
                        : "border-neutral-200 hover:border-[#10264B]/40 bg-white",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "w-4 h-4 rounded-full mt-0.5 flex items-center justify-center text-[9px] font-bold transition-colors",
                          selectedPaymentMethod === "MANUAL_UPI"
                            ? "bg-[#10264B] text-[#F5B817]"
                            : "border border-neutral-300 bg-white",
                        )}
                      >
                        {selectedPaymentMethod === "MANUAL_UPI" ? "✓" : ""}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-[#10264B]">
                            Direct UPI Transfer &amp; QR Scanner
                          </p>
                          {!paymentSettings?.razorpayAvailable && (
                            <span className="text-[9px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200">
                              Recommended
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          Scan store QR or transfer via UPI app and submit your 12-digit UTR reference.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {paymentSettings &&
                  !paymentSettings.razorpayAvailable &&
                  !paymentSettings.manualUpiEnabled && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      No payment gateways are currently active. Please contact support.
                    </div>
                  )}
              </div>
            </div>

            {/* Submit Action */}
            <button
              type="submit"
              disabled={
                isSubmitting ||
                (items.length === 0 && !pendingRazorpayOrder) ||
                Boolean(
                  paymentSettings &&
                    !paymentSettings.razorpayAvailable &&
                    !paymentSettings.manualUpiEnabled,
                )
              }
              className="w-full py-4 rounded-xl bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-xs font-sans font-extrabold uppercase tracking-[0.18em] shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.99] flex items-center justify-center cursor-pointer"
            >
              {isSubmitting
                ? "Initiating Order..."
                : pendingRazorpayOrder && selectedPaymentMethod === "RAZORPAY"
                ? `Retry ${formatCurrency(pendingRazorpayOrder.amountPaise)} via Razorpay`
                : effectiveTotals
                ? selectedPaymentMethod === "MANUAL_UPI"
                  ? `Pay ${formatCurrency(effectiveTotals.totalPaise)} via UPI`
                  : `Pay ${formatCurrency(effectiveTotals.totalPaise)} via Razorpay`
                : "Proceed to Payment"}
            </button>
          </form>
        </div>

        {/* Right Column: Order Summary (5 cols) */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4 text-xs sticky top-32">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500 pb-2 border-b border-neutral-200">
              Order Summary ({items.length})
            </h2>

            {/* Items scroll */}
            <div className="divide-y divide-neutral-100 max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.variantId} className="flex items-center gap-3 py-3">
                  <div className="relative h-14 w-12 flex-shrink-0 overflow-hidden rounded-lg bg-[#F4F5F7] border border-neutral-200">
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.productName}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-neutral-400">
                        IMG
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-neutral-900 truncate">
                      {item.productName}
                    </p>
                    <p className="text-[11px] text-neutral-500 font-mono">
                      Qty: {item.quantity} • {formatCurrency(item.pricePaise)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-neutral-900">
                    {formatCurrency(item.lineTotalPaise)}
                  </span>
                </div>
              ))}
            </div>

            {/* Promo / Coupon Code Input */}
            <div className="pt-3 border-t border-neutral-200 space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                Promo / Coupon Code
              </label>

              {appliedCoupon ? (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                  <div>
                    <span className="font-mono font-bold text-xs">{appliedCoupon.code}</span>
                    <span className="text-[11px] ml-2 text-emerald-700">
                      (-{formatCurrency(appliedCoupon.discountPaise)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter promo code (e.g. MALLI10)"
                    className="flex-1 rounded-xl border border-neutral-300 bg-[#F8FAFC] px-3 py-2 text-xs font-mono uppercase text-[#10264B] focus:border-[#10264B] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={couponLoading || !couponInput.trim()}
                    className="px-4 py-2 rounded-xl bg-[#10264B] hover:bg-[#0B1B36] text-white text-xs font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer transition"
                  >
                    {couponLoading ? "..." : "Apply"}
                  </button>
                </div>
              )}

              {couponFeedback && (
                <p
                  className={`text-[11px] font-medium ${
                    couponFeedback.type === "success" ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  {couponFeedback.text}
                </p>
              )}
            </div>

            {/* Totals */}
            {effectiveTotals && (
              <div className="space-y-2 pt-3 border-t border-neutral-200">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatCurrency(effectiveTotals.subtotalPaise)}</span>
                </div>
                {effectiveTotals.couponDiscountPaise > 0 && appliedCoupon && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Promo Code ({appliedCoupon.code})</span>
                    <span className="font-mono">
                      -{formatCurrency(effectiveTotals.couponDiscountPaise)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-neutral-600">
                  <div>
                    <span>
                      Shipping (
                      {effectiveShippingMethod === "EXPRESS" ? "Express" : "Standard"})
                    </span>
                    <span className="block text-[10px] text-neutral-400">
                      {effectiveShippingMethod === "EXPRESS"
                        ? shippingConfig.expressDeliveryText
                        : !shippingConfig.shippingEnabled ||
                          shippingConfig.standardShippingPaise <= 0
                        ? `Complimentary • ${shippingConfig.estimatedDeliveryText}`
                        : shippingConfig.freeShippingThresholdPaise > 0
                        ? `Free ≥ ${formatCurrency(
                            shippingConfig.freeShippingThresholdPaise,
                          )} (else ${formatCurrency(
                            shippingConfig.standardShippingPaise,
                          )}) • ${shippingConfig.estimatedDeliveryText}`
                        : `Flat ${formatCurrency(
                            shippingConfig.standardShippingPaise,
                          )} • ${shippingConfig.estimatedDeliveryText}`}
                    </span>
                  </div>
                  <span className="font-semibold text-[#10264B]">
                    {effectiveTotals.shippingPaise === 0
                      ? "Complimentary"
                      : formatCurrency(effectiveTotals.shippingPaise)}
                  </span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>Estimated GST (5%)</span>
                  <span className="font-mono">{formatCurrency(effectiveTotals.taxPaise)}</span>
                </div>
                <div className="flex justify-between text-base font-black text-[#10264B] pt-3 border-t border-neutral-200">
                  <span>Grand Total</span>
                  <span className="font-mono">{formatCurrency(effectiveTotals.totalPaise)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
