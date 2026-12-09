import { redirect } from "next/navigation";
import Link from "next/link";

export default async function OrderSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ orderNumber?: string }>;
}) {
  const { orderNumber } = await searchParams;

  if (orderNumber) {
    redirect(`/order/confirmed/${encodeURIComponent(orderNumber)}`);
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4 font-sans text-[#10264B]">
      <h1 className="text-2xl font-sans font-extrabold text-[#10264B]">
        Order Confirmation
      </h1>
      <p className="text-xs text-neutral-600">
        Please visit your account orders to review your order status.
      </p>
      <div className="pt-4 flex justify-center gap-3">
        <Link
          href="/men"
          className="px-8 py-3 rounded-full bg-[#10264B] hover:bg-[#0B1B36] text-white text-xs font-bold uppercase tracking-widest transition-colors"
        >
          Continue Shopping
        </Link>
        <Link
          href="/account"
          className="px-8 py-3 rounded-full border border-neutral-300 bg-white text-[#10264B] text-xs font-bold uppercase tracking-widest hover:border-[#10264B] transition-colors"
        >
          My Account
        </Link>
      </div>
    </div>
  );
}
