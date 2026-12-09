"use client";

import Link from "next/link";
import { StoreTrustBar } from "./StoreTrustBar";
import type { StoreShippingSettings } from "@/lib/shipping";

export function StoreFooter({
  shippingSettings,
}: {
  shippingSettings?: StoreShippingSettings;
}) {
  return (
    <>
      <StoreTrustBar shippingSettings={shippingSettings} />
      <footer className="bg-[#0B1B36] text-neutral-200 border-t border-[#10264B] font-sans">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            {/* Brand Philosophy */}
            <div className="md:col-span-1 space-y-4">
              <span className="font-sans text-xl font-extrabold tracking-[0.18em] uppercase text-white block">
                MALLI <span className="text-[#F5B817]">&amp;</span> CO.
              </span>
              <p className="text-xs text-neutral-300 leading-relaxed font-normal">
                Crafted in Hyderabad. Rooted in breathable Indian cottons and French linens, designed for modern gentlemen and joyful kids&apos; wardrobes.
              </p>
              <div className="text-[11px] text-neutral-400 font-mono space-y-0.5">
                <p>GSTIN: 36AAECM5544J1Z8</p>
                <p>Telangana, India</p>
              </div>
            </div>

            {/* Collections */}
            <div className="space-y-3 text-xs">
              <h4 className="font-bold uppercase tracking-widest text-[#F5B817] text-[11px]">
                Collections
              </h4>
              <ul className="space-y-2.5 text-neutral-300">
                <li>
                  <Link
                    href="/collections"
                    className="hover:text-[#F5B817] transition-colors text-[#F5B817] font-semibold"
                  >
                    All Collections →
                  </Link>
                </li>
                <li>
                  <Link href="/men" className="hover:text-white transition-colors">
                    Men&apos;s Collection
                  </Link>
                </li>
                <li>
                  <Link href="/kids" className="hover:text-white transition-colors">
                    Kids&apos; Festive &amp; Casuals
                  </Link>
                </li>
                <li>
                  <Link href="/category/mens-shirts" className="hover:text-white transition-colors">
                    Men&apos;s Shirts
                  </Link>
                </li>
                <li>
                  <Link href="/category/mens-t-shirts" className="hover:text-white transition-colors">
                    Men&apos;s T-Shirts
                  </Link>
                </li>
              </ul>
            </div>

            {/* Client Concierge */}
            <div className="space-y-3 text-xs">
              <h4 className="font-bold uppercase tracking-widest text-[#F5B817] text-[11px]">
                Client Care
              </h4>
              <ul className="space-y-2.5 text-neutral-300">
                <li>
                  <Link href="/account" className="hover:text-white transition-colors">
                    My Orders &amp; Account
                  </Link>
                </li>
                <li>
                  <Link href="/search" className="hover:text-white transition-colors">
                    Shop All Apparel
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-white transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white transition-colors">
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <span className="text-neutral-400">concierge@malliandco.com</span>
                </li>
              </ul>
            </div>

            {/* Brand Highlights */}
            <div className="space-y-3 text-xs">
              <h4 className="font-bold uppercase tracking-widest text-[#F5B817] text-[11px]">
                Visit &amp; Support
              </h4>
              <p className="text-neutral-300 text-[11.5px] leading-relaxed">
                Near Vikas Pre School, Govt High School Road, Mallampet, Bachupally, Hyderabad, Telangana - 500090
              </p>
              <div className="pt-1 flex flex-wrap gap-2">
                <Link
                  href="/men"
                  className="inline-flex items-center px-3.5 py-2 rounded-lg bg-[#F5B817] hover:bg-[#E5A707] text-[#10264B] text-[11px] font-extrabold uppercase tracking-wider transition-colors"
                >
                  Shop Men
                </Link>
                <Link
                  href="/kids"
                  className="inline-flex items-center px-3.5 py-2 rounded-lg border border-white/25 hover:border-[#F5B817] text-white hover:text-[#F5B817] text-[11px] font-bold uppercase tracking-wider transition-colors"
                >
                  Shop Kids
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-[11px] text-neutral-400 gap-4">
            <p>© {new Date().getFullYear()} Malli &amp; Co. Luxury Apparel Pvt. Ltd. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="/privacy" className="hover:text-[#F5B817] transition-colors">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-[#F5B817] transition-colors">
                Terms of Service
              </Link>
            </div>
            <p className="font-medium text-neutral-300">Handcrafted in India • Zero compromise on quality</p>
          </div>
        </div>
      </footer>
    </>
  );
}
