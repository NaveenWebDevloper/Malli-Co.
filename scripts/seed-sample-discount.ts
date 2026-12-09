import { connectDB } from "../lib/db.ts";
import { Campaign } from "../models/Campaign.ts";
import { Coupon } from "../models/Coupon.ts";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

async function seedSampleDiscounts() {
  await connectDB();

  const now = new Date();
  const sixMonthsLater = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000);

  // 1. Sample 15% Storewide Discount for all items on Storefront Cards
  const storewideDiscount = await Campaign.findOneAndUpdate(
    { slug: "storewide-15-off" },
    {
      $set: {
        name: "Storewide 15% Off",
        slug: "storewide-15-off",
        type: "SEASONAL",
        description: "Enjoy a flat 15% launch discount across all Men's and Kids' apparel.",
        startsAt: new Date(now.getTime() - 60 * 60 * 1000),
        endsAt: sixMonthsLater,
        active: true,
        priority: 20,
        discount: {
          kind: "PERCENT",
          value: 15,
        },
        scope: {
          mode: "ALL",
          ids: [],
          excludeProductIds: [],
        },
        display: {
          badgeLabel: "15% OFF",
          themeColor: "#E11D48",
          showCountdown: false,
          landingEnabled: false,
        },
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  console.log("Seeded Storewide 15% Discount:", {
    id: storewideDiscount._id.toString(),
    name: storewideDiscount.name,
    active: storewideDiscount.active,
  });

  // 2. Sample Checkout Promo Code (MALLI10)
  const sampleCoupon = await Coupon.findOneAndUpdate(
    { code: "MALLI10" },
    {
      $set: {
        code: "MALLI10",
        title: "Extra 10% Off at Checkout",
        description: "Get an additional 10% off orders above ₹999 at checkout.",
        kind: "PERCENT",
        value: 10,
        minOrderPaise: 99900,
        startsAt: new Date(now.getTime() - 60 * 60 * 1000),
        endsAt: sixMonthsLater,
        active: true,
      },
      $setOnInsert: {
        usedCount: 0,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  console.log("Seeded Sample Checkout Coupon:", {
    id: sampleCoupon._id.toString(),
    code: sampleCoupon.code,
    active: sampleCoupon.active,
  });

  process.exit(0);
}

seedSampleDiscounts().catch((err) => {
  console.error("Failed to seed sample discounts:", err);
  process.exit(1);
});
