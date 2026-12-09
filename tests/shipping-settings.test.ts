import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SHIPPING_SETTINGS,
  UpdateShippingSettingsSchema,
  computeShippingPaise,
} from "../lib/shipping.ts";
import { computeCartTotals, type PopulatedCartItem } from "../lib/cart.ts";
import { CheckoutPayloadSchema } from "../lib/validations/cart.ts";
import { ValidateCouponPayloadSchema } from "../lib/validations/discount.ts";

describe("Shipping Charges Logic, Express Tier & Admin Validation", () => {
  describe("1. UpdateShippingSettingsSchema Zod Validation (Rule 6)", () => {
    it("accepts valid integer-paise standard & express shipping settings", () => {
      const parsed = UpdateShippingSettingsSchema.safeParse({
        shippingEnabled: true,
        standardShippingPaise: 9900, // ₹99.00
        freeShippingThresholdPaise: 149900, // ₹1,499.00
        estimatedDeliveryText: "2–4 business days across India",
        shippingPolicyNote: "Free delivery above ₹1,499.",
        expressShippingEnabled: true,
        expressShippingPaise: 24900, // ₹249.00
        expressDeliveryText: "Next-day priority air delivery",
      });
      assert.equal(parsed.success, true);
    });

    it("rejects negative or floating-point paise amounts", () => {
      assert.equal(
        UpdateShippingSettingsSchema.safeParse({
          ...DEFAULT_SHIPPING_SETTINGS,
          standardShippingPaise: -100,
        }).success,
        false,
      );
      assert.equal(
        UpdateShippingSettingsSchema.safeParse({
          ...DEFAULT_SHIPPING_SETTINGS,
          expressShippingPaise: 99.5,
        }).success,
        false,
      );
    });
  });

  describe("2. Dynamic Shipping & Express Calculations (Integer Paise)", () => {
    it("applies custom fee below threshold and waives shipping at or above threshold", () => {
      const config = {
        shippingEnabled: true,
        standardShippingPaise: 9900, // ₹99
        freeShippingThresholdPaise: 149900, // ₹1,499
      };

      assert.equal(computeShippingPaise(0, config), 0);
      assert.equal(computeShippingPaise(149800, config), 9900);
      assert.equal(computeShippingPaise(149900, config), 0);
      assert.equal(computeShippingPaise(250000, config), 0);
    });

    it("returns complimentary 0 standard shipping when shippingEnabled is false", () => {
      const config = {
        shippingEnabled: false,
        standardShippingPaise: 15000,
        freeShippingThresholdPaise: 200000,
      };
      assert.equal(computeShippingPaise(99900, config), 0);
    });

    it("charges flat fee on all positive orders when threshold is 0 and rules are active", () => {
      const config = {
        shippingEnabled: true,
        standardShippingPaise: 7900, // ₹79 flat
        freeShippingThresholdPaise: 0,
      };
      assert.equal(computeShippingPaise(500000, config), 7900);
      assert.equal(computeShippingPaise(0, config), 0);
    });

    it("applies express fee when EXPRESS is selected and enabled, else falls back to standard", () => {
      const enabledConfig = {
        shippingEnabled: true,
        standardShippingPaise: 15000,
        freeShippingThresholdPaise: 200000,
        expressShippingEnabled: true,
        expressShippingPaise: 29900,
      };

      // Even above standard free-shipping threshold, express fee applies
      assert.equal(computeShippingPaise(300000, enabledConfig, "STANDARD"), 0);
      assert.equal(computeShippingPaise(300000, enabledConfig, "EXPRESS"), 29900);

      // When expressShippingEnabled is false, requesting EXPRESS computes standard rate
      const disabledConfig = { ...enabledConfig, expressShippingEnabled: false };
      assert.equal(computeShippingPaise(300000, disabledConfig, "EXPRESS"), 0);
      assert.equal(computeShippingPaise(99900, disabledConfig, "EXPRESS"), 15000);
    });
  });

  describe("3. Checkout & Coupon Schema ShippingMethod Support", () => {
    it("accepts EXPRESS and defaults to STANDARD on checkout and coupon payloads", () => {
      const baseCheckout = {
        items: [{ variantId: "507f1f77bcf86cd799439011", quantity: 1 }],
        shippingAddress: {
          name: "Aarav Sharma",
          phone: "9876543210",
          email: "aarav@example.com",
          street: "Banjara Hills Road No 10",
          city: "Hyderabad",
          state: "Telangana",
          postalCode: "500034",
        },
      };

      const defaultCheckout = CheckoutPayloadSchema.safeParse(baseCheckout);
      assert.equal(defaultCheckout.success, true);
      if (defaultCheckout.success) {
        assert.equal(defaultCheckout.data.shippingMethod, "STANDARD");
      }

      const expressCheckout = CheckoutPayloadSchema.safeParse({
        ...baseCheckout,
        shippingMethod: "EXPRESS",
      });
      assert.equal(expressCheckout.success, true);
      if (expressCheckout.success) {
        assert.equal(expressCheckout.data.shippingMethod, "EXPRESS");
      }

      const couponParsed = ValidateCouponPayloadSchema.safeParse({
        code: "MALLI10",
        shippingMethod: "EXPRESS",
      });
      assert.equal(couponParsed.success, true);
      if (couponParsed.success) {
        assert.equal(couponParsed.data.shippingMethod, "EXPRESS");
      }
    });
  });

  describe("4. Cart Totals Integration with Custom Admin Shipping Rules", () => {
    it("calculates subtotal + custom shipping + 5% GST strictly in integer paise", () => {
      const items: PopulatedCartItem[] = [
        {
          variantId: "v1",
          productId: "p1",
          productName: "Men's Linen Shirt",
          productSlug: "mens-linen-shirt",
          sku: "MC-001",
          pricePaise: 120000, // ₹1,200.00
          options: { Size: "M" },
          quantity: 1,
          stockAvailable: 5,
          isAvailable: true,
          lineTotalPaise: 120000,
        },
      ];

      const totals = computeCartTotals(items, {
        shippingEnabled: true,
        standardShippingPaise: 9900, // ₹99
        freeShippingThresholdPaise: 150000, // ₹1,500
      });

      assert.equal(totals.subtotalPaise, 120000);
      assert.equal(totals.shippingPaise, 9900);
      assert.equal(totals.taxPaise, 6000); // 5% of ₹1,200 = ₹60
      assert.equal(totals.totalPaise, 120000 + 9900 + 6000);
    });
  });
});

