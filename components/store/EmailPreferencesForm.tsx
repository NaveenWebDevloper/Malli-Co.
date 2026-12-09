"use client";

import { useState } from "react";

export function EmailPreferencesForm({ token }: { token: string }) {
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
  const unsubscribe = async () => {
    setStatus("saving");
    try {
      const response = await fetch("/api/email/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) throw new Error("Could not update preferences");
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  return <div className="space-y-3">
    {status === "done" ? <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">You’re unsubscribed from promotional emails. Order and delivery updates will continue.</p> : <button onClick={unsubscribe} disabled={status === "saving"} className="rounded-full bg-[#10264B] px-5 py-3 text-sm font-bold text-white hover:bg-[#0B1B36] disabled:opacity-60">{status === "saving" ? "Updating…" : "Unsubscribe from offers"}</button>}
    {status === "error" && <p role="alert" className="text-sm text-rose-700">We couldn’t update your preferences. Please try again.</p>}
  </div>;
}
