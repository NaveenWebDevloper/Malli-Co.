import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createUnsubscribeToken, getEmailTemplatePreview, verifyUnsubscribeToken } from "../lib/email.ts";

describe("Malli & Co. email templates and preference tokens", () => {
  it("renders the site logo and escapes customer-supplied content", () => {
    const email = getEmailTemplatePreview("ORDER_PAID_CUSTOMER", {
      title: "Order confirmed",
      message: "Hello <script>alert(1)</script>",
      orderNumber: "MC-EMAIL-1",
    });
    assert.match(email.html, /\/images\/logo-desktop\.png/);
    assert.match(email.html, /#10264B/);
    assert.match(email.html, /#F5B817/);
    assert.match(email.html, /&lt;script&gt;/);
    assert.doesNotMatch(email.html, /<script>alert\(1\)<\/script>/);
    assert.match(email.text, /MC-EMAIL-1/);
  });

  it("signs unsubscribe tokens and rejects tampering", () => {
    const previousSecret = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = "email-test-secret";
    try {
      const customerId = "64f123456789012345678901";
      const token = createUnsubscribeToken(customerId);
      assert.equal(verifyUnsubscribeToken(token), customerId);
      assert.equal(verifyUnsubscribeToken(`${token}x`), null);
      assert.equal(verifyUnsubscribeToken("not-a-token"), null);
    } finally {
      if (previousSecret === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = previousSecret;
    }
  });
});
