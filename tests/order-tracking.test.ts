import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { UpdateOrderTrackingSchema } from "../lib/validations/order.ts";
import { computeTrackingStage } from "../lib/order-tracking.ts";
import type { OrderStatus, PaymentStatus } from "../models/Order.ts";

describe("UpdateOrderTrackingSchema", () => {
  it("accepts secure carrier details", () => {
    assert.equal(UpdateOrderTrackingSchema.safeParse({ courierName: "BlueDart", trackingNumber: "12345678", trackingUrl: "https://bluedart.com/track/12345678", estimatedDeliveryAt: "2026-12-18" }).success, true);
  });
  it("rejects non-HTTPS tracking URLs", () => {
    assert.equal(UpdateOrderTrackingSchema.safeParse({ trackingUrl: "http://carrier.test/track" }).success, false);
  });
  it("rejects oversized strings", () => {
    assert.equal(UpdateOrderTrackingSchema.safeParse({ courierName: "x".repeat(81) }).success, false);
    assert.equal(UpdateOrderTrackingSchema.safeParse({ trackingNumber: "x".repeat(81) }).success, false);
    assert.equal(UpdateOrderTrackingSchema.safeParse({ trackingUrl: `https://${"x".repeat(2050)}.test` }).success, false);
  });
});

describe("computeTrackingStage", () => {
  const cases: [OrderStatus, PaymentStatus, number | null][] = [
    ["PENDING", "PENDING", 0], ["PAID", "PAID", 1], ["CONFIRMED", "PAID", 1],
    ["PACKED", "PAID", 2], ["SHIPPED", "PAID", 3], ["DELIVERED", "PAID", 4],
    ["CANCELLED", "FAILED", null], ["RETURNED", "REFUNDED", null],
  ];
  for (const [status, paymentStatus, stageIndex] of cases) {
    it(`maps ${status}/${paymentStatus} to stage ${stageIndex}`, () => {
      assert.equal(computeTrackingStage(status, paymentStatus, "Hyderabad").stageIndex, stageIndex);
    });
  }
  it("uses friendly city and refund copy", () => {
    assert.match(computeTrackingStage("SHIPPED", "PAID", "Hyderabad").headline, /Hyderabad/);
    assert.match(computeTrackingStage("CANCELLED", "REFUNDED").description, /refund/i);
  });
});
