"use client";

import { useState } from "react";
import { useCart } from "@/components/store/CartContext";

export function CopyTrackingButton({ trackingNumber }: { trackingNumber: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); }
  };
  return <button onClick={copy} className="text-xs font-semibold text-[#10264B] underline underline-offset-4">{copied ? "✓ Copied" : "Copy AWB"}</button>;
}

export function BuyAgainButton({ variantId }: { variantId: string }) {
  const { addToCart } = useCart();
  const [state, setState] = useState<"idle" | "adding" | "added" | "error">("idle");
  const add = async () => {
    setState("adding");
    try { await addToCart(variantId); setState("added"); window.setTimeout(() => setState("idle"), 2200); }
    catch { setState("error"); window.setTimeout(() => setState("idle"), 2200); }
  };
  return <button onClick={add} disabled={state === "adding"} className="rounded-full border border-[#10264B]/20 px-3 py-1.5 text-[11px] font-semibold text-[#10264B] hover:bg-[#10264B] hover:text-white disabled:opacity-50">{state === "added" ? "✓ Added to Cart" : state === "error" ? "Could not add" : state === "adding" ? "Adding…" : "Buy Again"}</button>;
}

export function PrintInvoiceButton() {
  return <button onClick={() => window.print()} className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-[#10264B] hover:border-[#10264B] print:hidden">Print / Save Invoice</button>;
}
