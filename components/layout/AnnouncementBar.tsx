"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  motion,
  useScroll,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";
import { formatCurrency } from "@/lib/currency";
import type { StoreShippingSettings } from "@/lib/shipping";

export interface ActiveCampaignItem {
  id: string;
  name: string;
  slug: string;
  endsAt: string;
  discountKind: "PERCENT" | "FLAT";
  discountValue: number;
}

function buildShippingNotice(settings: StoreShippingSettings | null): string {
  if (!settings) return "";
  if (!settings.shippingEnabled || settings.standardShippingPaise <= 0) {
    return "Complimentary Free Shipping on All Orders";
  }
  if (settings.freeShippingThresholdPaise > 0) {
    const thresholdDisplay = formatCurrency(
      settings.freeShippingThresholdPaise,
    ).replace(/\.00$/, "");
    return `Free Shipping on Orders Above ${thresholdDisplay}`;
  }
  const flatDisplay = formatCurrency(settings.standardShippingPaise).replace(
    /\.00$/,
    "",
  );
  return `Standard Delivery ${flatDisplay} (${settings.estimatedDeliveryText})`;
}

export function AnnouncementBar() {
  const prefersReducedMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const [isHidden, setIsHidden] = useState(false);
  const [isDismissed, setIsDismissed] = useState(true);
  const [campaign, setCampaign] = useState<ActiveCampaignItem | null>(null);
  const [shippingSettings, setShippingSettings] =
    useState<StoreShippingSettings | null>(null);
  const [timeText, setTimeText] = useState<string>("");
  const clockDriftMs = useRef<number>(0);
  const lastScrollY = useRef(0);

  const setBarHeightVar = (heightPx: number) => {
    if (typeof document !== "undefined") {
      document.documentElement.style.setProperty(
        "--announcement-height",
        `${heightPx}px`,
      );
    }
  };

  useEffect(() => {
    let isMounted = true;

    Promise.allSettled([
      fetch("/api/campaigns/active").then((res) => (res.ok ? res.json() : null)),
      fetch("/api/settings/shipping").then((res) => (res.ok ? res.json() : null)),
    ])
      .then(([campaignRes, shippingRes]) => {
        if (!isMounted) return;

        const campaignData =
          campaignRes.status === "fulfilled" ? campaignRes.value : null;
        const shippingData =
          shippingRes.status === "fulfilled" ? shippingRes.value : null;

        const loadedShipping: StoreShippingSettings | null =
          shippingData?.success && shippingData?.settings
            ? (shippingData.settings as StoreShippingSettings)
            : null;
        setShippingSettings(loadedShipping);

        const topCampaign =
          campaignData?.success &&
          Array.isArray(campaignData.campaigns) &&
          campaignData.campaigns.length > 0
            ? (campaignData.campaigns[0] as ActiveCampaignItem)
            : null;

        const announcementId = topCampaign?.id || (loadedShipping ? "shipping_policy" : "");
        if (!announcementId) {
          setIsDismissed(true);
          setBarHeightVar(0);
          return;
        }

        const dismissedId = sessionStorage.getItem("malli_dismissed_announcement");
        if (dismissedId === announcementId) {
          setIsDismissed(true);
          setBarHeightVar(0);
          return;
        }

        if (topCampaign) {
          const sNow = campaignData.serverNow || new Date().toISOString();
          clockDriftMs.current = new Date(sNow).getTime() - Date.now();
          setCampaign(topCampaign);
        }

        setIsDismissed(false);
        setBarHeightVar(36);
      })
      .catch(() => {
        if (isMounted) {
          setIsDismissed(true);
          setBarHeightVar(0);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!campaign?.endsAt || isDismissed) return;

    const endsAtMs = new Date(campaign.endsAt).getTime();

    const updateCountdown = () => {
      const effectiveNow = Date.now() + clockDriftMs.current;
      const diff = endsAtMs - effectiveNow;

      if (diff <= 0) {
        setTimeText("Ended");
        setCampaign(null);
        if (!shippingSettings) {
          setIsDismissed(true);
          setBarHeightVar(0);
        }
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor(
        (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
      );
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

      if (days > 0) {
        setTimeText(`${days}d ${hours}h`);
      } else {
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeText(`${hours}h ${minutes}m ${seconds}s`);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [campaign?.endsAt, isDismissed, shippingSettings]);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const diff = latest - lastScrollY.current;
    if (latest > 120 && diff > 10) {
      setIsHidden(true);
    } else if (diff < -6 || latest < 80) {
      setIsHidden(false);
    }
    lastScrollY.current = latest;
  });

  const handleDismiss = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const key = campaign?.id || "shipping_policy";
    sessionStorage.setItem("malli_dismissed_announcement", key);
    setIsDismissed(true);
    setBarHeightVar(0);
  };

  if (isDismissed || (!campaign && !shippingSettings)) {
    return null;
  }

  const shippingNotice = buildShippingNotice(shippingSettings);

  let bannerText = shippingNotice;
  let targetHref = "/collections";

  if (campaign) {
    const discountText =
      campaign.discountKind === "PERCENT"
        ? `Flat ${campaign.discountValue}% off`
        : `Flat ₹${campaign.discountValue / 100} off`;
    const campaignText = `${campaign.name}: ${discountText}${
      timeText ? ` — Ends in ${timeText}` : ""
    }`;
    bannerText = shippingNotice
      ? `${campaignText}  •  ${shippingNotice}`
      : campaignText;
    targetHref = `/sale/${campaign.slug}`;
  } else if (shippingSettings) {
    bannerText = `${shippingNotice}  •  Est. Delivery: ${shippingSettings.estimatedDeliveryText}`;
  }

  return (
    <motion.aside
      initial={{ y: 0 }}
      animate={{ y: isHidden ? -40 : 0 }}
      transition={{
        duration: prefersReducedMotion ? 0.01 : 0.25,
        ease: "easeInOut",
      }}
      className="fixed top-0 inset-x-0 z-50 h-[36px] bg-[#10264B] text-white border-b border-white/10 select-none shadow-sm"
      role="region"
      aria-label="Storewide Promotion & Shipping Announcement"
      aria-live="off"
    >
      <div className="w-full h-full max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center justify-between">
        <div className="w-6" />

        <Link
          href={targetHref}
          className="group inline-flex items-center justify-center gap-2 text-[10.5px] sm:text-[11.5px] font-sans font-semibold uppercase tracking-[0.14em] sm:tracking-[0.18em] text-white/95 hover:text-[#F5B817] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5B817] truncate"
        >
          <span className="truncate">{bannerText}</span>
          <span
            className="text-xs text-[#F5B817] transition-transform duration-200 group-hover:translate-x-1 shrink-0"
            aria-hidden="true"
          >
            →
          </span>
        </Link>

        <button
          type="button"
          onClick={handleDismiss}
          className="p-1 text-white/50 hover:text-white text-xs transition-colors rounded shrink-0 cursor-pointer"
          aria-label="Dismiss announcement bar"
        >
          ✕
        </button>
      </div>
    </motion.aside>
  );
}

export default AnnouncementBar;
