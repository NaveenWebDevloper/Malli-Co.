"use client";

import { useCallback, useEffect, useState } from "react";

interface EmailJob {
  _id: string;
  template: string;
  recipientEmail: string;
  recipientName?: string;
  status: "QUEUED" | "PROCESSING" | "SENT" | "FAILED" | "SKIPPED";
  attempts: number;
  nextAttemptAt: string;
  sentAt?: string;
  lastError?: string;
  createdAt: string;
}

export function EmailOutboxManager() {
  const [jobs, setJobs] = useState<EmailJob[]>([]);
  const [counts, setCounts] = useState({ queued: 0, failed: 0, sent: 0 });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/emails", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load delivery log");
      setJobs(data.emails);
      setCounts(data.counts);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load delivery log");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const retry = async (id: string) => {
    setRetrying(id);
    try {
      const response = await fetch(`/api/admin/emails/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "RETRY" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not retry email");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not retry email"); }
    finally { setRetrying(null); }
  };

  const metric = (label: string, value: number, tone: string) => <div className="rounded-xl border border-neutral-200 bg-white p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">{label}</p><p className={`mt-1 text-2xl font-extrabold ${tone}`}>{value}</p></div>;
  return <div className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Email delivery</h1><p className="mt-1 text-xs text-neutral-500">Queue health and recent delivery attempts.</p></div><button onClick={() => void load()} className="rounded-lg border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700">Refresh</button></div><div className="grid gap-3 sm:grid-cols-3">{metric("Queued", counts.queued, "text-amber-700")}{metric("Failed", counts.failed, "text-rose-700")}{metric("Sent", counts.sent, "text-emerald-700")}</div>{error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}<div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white"><div className="border-b border-neutral-200 px-4 py-3 text-xs font-bold text-neutral-700">Recent email jobs</div>{loading ? <p className="p-6 text-sm text-neutral-500">Loading delivery log…</p> : jobs.length === 0 ? <p className="p-6 text-sm text-neutral-500">No emails have been queued yet.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-xs"><thead className="bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500"><tr><th className="px-4 py-3">Message</th><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Attempts</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3">Action</th></tr></thead><tbody className="divide-y divide-neutral-100">{jobs.map((job) => <tr key={job._id}><td className="px-4 py-3"><p className="font-semibold text-neutral-800">{job.template.replaceAll("_", " ")}</p>{job.lastError && <p className="mt-1 max-w-xs text-[10px] text-rose-700">{job.lastError}</p>}</td><td className="px-4 py-3 text-neutral-600">{job.recipientName || job.recipientEmail}<br /><span className="text-[10px] text-neutral-400">{job.recipientEmail}</span></td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${job.status === "SENT" ? "bg-emerald-50 text-emerald-700" : job.status === "FAILED" ? "bg-rose-50 text-rose-700" : job.status === "QUEUED" ? "bg-amber-50 text-amber-700" : "bg-neutral-100 text-neutral-600"}`}>{job.status}</span></td><td className="px-4 py-3 text-neutral-600">{job.attempts}</td><td className="px-4 py-3 text-neutral-500">{new Date(job.sentAt || job.createdAt).toLocaleString("en-IN")}</td><td className="px-4 py-3">{job.status === "FAILED" && <button onClick={() => void retry(job._id)} disabled={retrying === job._id} className="font-semibold text-[#10264B] underline disabled:opacity-50">{retrying === job._id ? "Retrying…" : "Retry"}</button>}</td></tr>)}</tbody></table></div>}</div></div>;
}
