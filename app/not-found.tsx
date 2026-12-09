import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[#F8FAFC] font-sans">
      <span className="text-4xl mb-4">🏛️</span>
      <h1 className="text-2xl font-sans font-black uppercase tracking-wider text-[#10264B] mb-2">
        Page Not Found
      </h1>
      <p className="text-xs text-neutral-500 max-w-sm mb-6">
        The product or page you are looking for does not exist or has been relocated.
      </p>
      <Link
        href="/"
        className="px-6 py-2.5 rounded-full bg-[#10264B] text-white text-xs font-bold uppercase tracking-widest hover:bg-[#0B1B36] transition-all shadow-sm"
      >
        Return to Home
      </Link>
    </div>
  );
}
