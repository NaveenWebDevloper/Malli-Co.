import Link from "next/link";
import { connectDB } from "@/lib/db";
import { Customer } from "@/models/Customer";
import { verifyUnsubscribeToken } from "@/lib/email";
import { EmailPreferencesForm } from "@/components/store/EmailPreferencesForm";

export const metadata = { title: "Email Preferences | Malli & Co.", robots: { index: false, follow: false } };

export default async function EmailPreferencesPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const customerId = token ? verifyUnsubscribeToken(token) : null;
  if (!customerId) return <main className="mx-auto max-w-xl px-4 py-20 text-center"><h1 className="text-2xl font-bold text-[#10264B]">Email preferences</h1><p className="mt-3 text-sm text-neutral-600">This preference link is invalid or incomplete. Use the latest link from a Malli &amp; Co. email.</p><Link href="/" className="mt-6 inline-block text-sm font-semibold text-[#10264B] underline">Return to Malli &amp; Co.</Link></main>;

  await connectDB();
  const customer = await Customer.findById(customerId).select("name marketingConsent").lean();
  if (!customer) return <main className="mx-auto max-w-xl px-4 py-20 text-center"><h1 className="text-2xl font-bold text-[#10264B]">Email preferences</h1><p className="mt-3 text-sm text-neutral-600">This email preference link is no longer valid.</p></main>;

  return <main className="mx-auto max-w-xl px-4 py-16 sm:py-24"><section className="rounded-2xl border border-neutral-200 bg-white p-7 text-center shadow-sm sm:p-10"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9A7400]">Malli &amp; Co.</p><h1 className="mt-2 text-2xl font-extrabold text-[#10264B]">Email preferences</h1><p className="mt-4 text-sm leading-6 text-neutral-600">{customer.marketingConsent ? `Manage promotional emails for ${customer.name}.` : "You’re already unsubscribed from promotional emails."}</p>{customer.marketingConsent && <div className="mt-6"><EmailPreferencesForm token={token!} /></div>}<p className="mt-6 text-xs text-neutral-500">Essential order, payment, and delivery messages are not affected.</p></section></main>;
}
