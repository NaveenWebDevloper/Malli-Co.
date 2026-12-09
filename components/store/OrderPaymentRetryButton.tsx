"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface OrderPaymentRetryButtonProps {
  orderNumber: string;
  razorpayOrderId?: string;
  keyId?: string;
  amountPaise: number;
  customer: {
    name: string;
    email: string;
    phone: string;
  };
}

export function OrderPaymentRetryButton({
  orderNumber,
  razorpayOrderId,
  keyId,
  amountPaise,
  customer,
}: OrderPaymentRetryButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRetry = async () => {
    setLoading(true);
    setError(null);

    try {
      // Ensure Razorpay script is loaded
      if (typeof (window as unknown as { Razorpay?: unknown }).Razorpay === "undefined") {
        const loaded = await new Promise<boolean>((resolve) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve(true);
          script.onerror = () => resolve(false);
          document.body.appendChild(script);
        });
        if (!loaded) {
          throw new Error("Could not load Razorpay Checkout. Please check your connection.");
        }
      }

      let resolvedKeyId = keyId?.trim() || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() || "";
      if (!resolvedKeyId) {
        const settingsRes = await fetch("/api/checkout/payment-settings", { cache: "no-store" });
        if (settingsRes.ok) {
          const settingsData = await settingsRes.json();
          resolvedKeyId = settingsData?.settings?.razorpayKeyId || "";
        }
      }

      if (!resolvedKeyId) {
        throw new Error("Razorpay payment gateway is not configured.");
      }

      const contactDigits = (customer.phone || "").replace(/\D/g, "").slice(-10);
      const prefillData: Record<string, string> = {};
      if (customer.name?.trim()) prefillData.name = customer.name.trim();
      if (customer.email?.trim() && customer.email.includes("@")) {
        prefillData.email = customer.email.trim();
      }
      if (contactDigits.length === 10) prefillData.contact = contactDigits;

      const options = {
        key: resolvedKeyId,
        amount: amountPaise,
        currency: "INR",
        name: "Malli & Co.",
        description: `Order #${orderNumber} Payment`,
        ...(razorpayOrderId ? { order_id: razorpayOrderId } : {}),
        prefill: prefillData,
        theme: {
          color: "#10264B",
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
          },
        },
        handler: async function (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) {
          try {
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

            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok) {
              throw new Error(verifyData.error || "Payment verification failed.");
            }

            router.refresh();
          } catch (verifyErr) {
            setError(
              verifyErr instanceof Error
                ? verifyErr.message
                : "Payment verification failed. Please contact support.",
            );
            setLoading(false);
          }
        },
      };

      type RazorpayConstructorType = new (opts: typeof options) => {
        open: () => void;
        on: (
          event: string,
          handler: (resp: { error?: { description?: string } }) => void,
        ) => void;
      };

      const RazorpayConstructor = (
        window as unknown as { Razorpay: RazorpayConstructorType }
      ).Razorpay;

      const rzp = new RazorpayConstructor(options);
      rzp.on("payment.failed", (resp) => {
        setLoading(false);
        setError(resp.error?.description || "Payment failed at bank.");
      });

      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open payment gateway");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs text-center border border-red-200">
          {error}
        </div>
      )}
      <button
        type="button"
        onClick={handleRetry}
        disabled={loading}
        className="w-full py-3.5 px-6 rounded-xl bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-xs font-sans font-extrabold uppercase tracking-wider shadow-sm transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
      >
        {loading ? "Opening Razorpay Gateway..." : "Pay Now via Razorpay →"}
      </button>
    </div>
  );
}
