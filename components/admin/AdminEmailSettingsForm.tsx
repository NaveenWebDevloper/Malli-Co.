"use client";

import { useEffect, useState } from "react";

export function AdminEmailSettingsForm({ initialRecipients }: { initialRecipients: string[] }) {
  const [value, setValue] = useState(initialRecipients.join(", "));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => setValue(initialRecipients.join(", ")), [initialRecipients]);

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const recipients = value.split(/[;,\n]/).map((email) => email.trim()).filter(Boolean);
      const response = await fetch("/api/admin/settings/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipients }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save recipients");
      setValue(data.recipients.join(", "));
      setMessage("Admin notification emails saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save recipients");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="max-w-3xl">
        <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Admin email notifications</h2>
        <p className="mt-2 text-xs leading-5 text-neutral-500">Choose who receives paid order and UPI payment review alerts. Enter one or more email addresses separated by commas or new lines.</p>
        <textarea
          aria-label="Admin notification email addresses"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          rows={3}
          placeholder="admin@example.com, orders@example.com"
          className="mt-4 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={busy} className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900">
            {busy ? "Saving…" : "Save notification emails"}
          </button>
          {message && <p role="status" className="text-xs text-neutral-600 dark:text-neutral-300">{message}</p>}
        </div>
      </div>
    </section>
  );
}
