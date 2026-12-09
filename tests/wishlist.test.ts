import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import {
  ToggleWishlistSchema,
  RemoveWishlistItemSchema,
} from "../lib/validations/wishlist.ts";
import { mergeWishlistItems } from "../lib/wishlist.ts";
import { resolvePrice, type HydratedCampaign } from "../lib/pricing.ts";
import type { IWishlistItem } from "../models/Wishlist.ts";

describe("Wishlist Validation, Deduplication Merge & Server Pricing", () => {
  const prodA = new mongoose.Types.ObjectId();
  const prodB = new mongoose.Types.ObjectId();
  const prodC = new mongoose.Types.ObjectId();
  const varA = new mongoose.Types.ObjectId();

  describe("1. Zod Schema Validation (Rule 6)", () => {
    it("accepts valid productId with optional color & variant", () => {
      const parsed = ToggleWishlistSchema.safeParse({
        productId: prodA.toString(),
        preferredVariantId: varA.toString(),
        preferredColor: "Navy Blue",
      });
      assert.equal(parsed.success, true);
      if (parsed.success) {
        assert.equal(parsed.data.action, "toggle");
        assert.equal(parsed.data.preferredColor, "Navy Blue");
      }
    });

    it("rejects malformed non-ObjectId strings", () => {
      const parsed = ToggleWishlistSchema.safeParse({
        productId: "not-a-valid-id",
      });
      assert.equal(parsed.success, false);
    });

    it("enforces either productId or clearAll on DELETE validation", () => {
      assert.equal(RemoveWishlistItemSchema.safeParse({}).success, false);
      assert.equal(
        RemoveWishlistItemSchema.safeParse({ clearAll: true }).success,
        true,
      );
      assert.equal(
        RemoveWishlistItemSchema.safeParse({ productId: prodA.toString() }).success,
        true,
      );
    });
  });

  describe("2. Guest-to-Customer Deduplicating Merge", () => {
    it("merges guest and customer wishlist items without duplicate productIds and keeps latest metadata", () => {
      const olderDate = new Date("2026-12-01T10:00:00Z");
      const newerDate = new Date("2026-12-09T12:00:00Z");
      const midDate = new Date("2026-12-05T08:00:00Z");

      const primary: IWishlistItem[] = [
        {
          productId: prodA,
          preferredColor: "Blue",
          addedAt: olderDate,
        },
        {
          productId: prodB,
          preferredColor: "Olive",
          addedAt: midDate,
        },
      ];

      const guest: IWishlistItem[] = [
        {
          productId: prodA,
          preferredColor: "Pink",
          preferredVariantId: varA,
          addedAt: newerDate,
        },
        {
          productId: prodC,
          preferredColor: "White",
          addedAt: midDate,
        },
      ];

      const merged = mergeWishlistItems(primary, guest);
      assert.equal(merged.length, 3);
      assert.equal(merged[0].productId.toString(), prodA.toString());
      assert.equal(merged[0].preferredColor, "Pink");
      assert.equal(merged[0].preferredVariantId?.toString(), varA.toString());

      const ids = new Set(merged.map((m) => m.productId.toString()));
      assert.equal(ids.size, 3);
    });
  });

  describe("3. Dynamic Integer-Paise Pricing Integrity (Rules 1 & 2)", () => {
    it("computes discounted wishlist item price dynamically server-side in integer paise", () => {
      const now = new Date("2026-12-10T00:00:00Z");
      const campaigns = [
        {
          _id: new mongoose.Types.ObjectId(),
          name: "Storewide 15% Off",
          slug: "storewide-15-off",
          discount: { kind: "PERCENT", value: 15 },
          scope: { mode: "ALL", ids: [], excludeProductIds: [] },
          display: { badgeLabel: "15% OFF", showCountdown: false, landingEnabled: false },
          active: true,
          priority: 10,
          startsAt: new Date("2026-12-01T00:00:00Z"),
          endsAt: new Date("2027-05-01T00:00:00Z"),
        } as unknown as HydratedCampaign,
      ];

      const product = {
        _id: prodA,
        basePricePaise: 149900, // ₹1,499.00
        gender: "MEN",
      };

      const resolved = resolvePrice({ pricePaise: 149900 }, product, campaigns, now);
      assert.equal(Number.isInteger(resolved.finalPrice), true);
      assert.equal(resolved.basePrice, 149900);
      assert.equal(resolved.finalPrice, 127415); // ₹1,274.15 exact integer paise
      assert.equal(resolved.discountPercent, 15);
    });
  });
});

