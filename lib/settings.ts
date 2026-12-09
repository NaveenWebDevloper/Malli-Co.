import { connectDB } from "./db.ts";
import { Setting } from "../models/Setting.ts";
import {
  DEFAULT_SHIPPING_SETTINGS,
  type StoreShippingSettings,
} from "./shipping.ts";

export { DEFAULT_SHIPPING_SETTINGS, type StoreShippingSettings };

export async function getAdminEmailRecipients(): Promise<string[]> {
  if (!process.env.MONGODB_URI && !process.env.MONGODB_DIRECT_URI) {
    return (process.env.ADMIN_NOTIFICATION_EMAILS || "").split(/[;,]/).map((email) => email.trim().toLowerCase()).filter(Boolean);
  }
  await connectDB();
  const doc = await Setting.findOne({ key: "ADMIN_NOTIFICATION_EMAILS" }).select("value").lean();
  const value = doc?.value || process.env.ADMIN_NOTIFICATION_EMAILS || "";
  return value.split(/[;,]/).map((email) => email.trim().toLowerCase()).filter(Boolean);
}

export async function updateAdminEmailRecipients(recipients: string[]): Promise<void> {
  await connectDB();
  await Setting.updateOne(
    { key: "ADMIN_NOTIFICATION_EMAILS" },
    { $set: { value: recipients.join(", "), description: "Recipients for admin transactional email alerts" } },
    { upsert: true },
  );
}

export interface StorePaymentSettings {
  manualUpiEnabled: boolean;
  storeUpiId: string;
  storeUpiName: string;
  storeUpiQrImage: string;
  storeUpiInstructions: string;
  razorpayEnabled: boolean;
  razorpayAvailable: boolean;
  razorpayActive: boolean;
  razorpayKeyId: string;
  razorpayKeyIdMasked: string;
  razorpayMode: "TEST" | "LIVE" | "UNCONFIGURED";
  razorpayWebhookConfigured: boolean;
}

export const DEFAULT_PAYMENT_SETTINGS: StorePaymentSettings = {
  manualUpiEnabled: true,
  storeUpiId: "malliandco@okaxis",
  storeUpiName: "Malli & Co.",
  storeUpiQrImage: "",
  storeUpiInstructions:
    "1. Scan the QR code or copy the UPI ID into your GPay, PhonePe, Paytm, or BHIM app.\n2. Pay the exact order total.\n3. Enter the 12-digit UTR number or Transaction ID below to verify your order.",
  razorpayEnabled: true,
  razorpayAvailable: false,
  razorpayActive: false,
  razorpayKeyId: "",
  razorpayKeyIdMasked: "",
  razorpayMode: "UNCONFIGURED",
  razorpayWebhookConfigured: false,
};

function maskRazorpayKeyId(keyId: string): string {
  if (!keyId) return "";
  if (keyId.length <= 12) return `${keyId.slice(0, 4)}••••`;
  return `${keyId.slice(0, 9)}••••${keyId.slice(-4)}`;
}

/**
 * Reads payment settings from MongoDB `Setting` collection,
 * returning defaults for any missing keys.
 */
export async function getStorePaymentSettings(): Promise<StorePaymentSettings> {
  await connectDB();

  const keys = [
    "MANUAL_UPI_ENABLED",
    "RAZORPAY_ENABLED",
    "STORE_UPI_ID",
    "STORE_UPI_NAME",
    "STORE_UPI_QR_IMAGE",
    "STORE_UPI_INSTRUCTIONS",
  ];

  const docs = await Setting.find({ key: { $in: keys } }).lean();
  const map = new Map<string, string>();
  for (const doc of docs) {
    map.set(doc.key, doc.value);
  }

  const razorpayKeyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  const razorpayWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "";

  const razorpayAvailable = Boolean(
    razorpayKeyId &&
      razorpayKeySecret &&
      !razorpayKeyId.includes("your_key_id") &&
      !razorpayKeySecret.includes("your_razorpay_key_secret"),
  );

  const razorpayEnabled = map.has("RAZORPAY_ENABLED")
    ? map.get("RAZORPAY_ENABLED") !== "false"
    : DEFAULT_PAYMENT_SETTINGS.razorpayEnabled;

  const razorpayActive = razorpayAvailable && razorpayEnabled;
  const razorpayMode: StorePaymentSettings["razorpayMode"] = !razorpayAvailable
    ? "UNCONFIGURED"
    : razorpayKeyId.startsWith("rzp_live_")
    ? "LIVE"
    : "TEST";
  const razorpayWebhookConfigured = Boolean(
    razorpayWebhookSecret &&
      !razorpayWebhookSecret.includes("your_razorpay_webhook_secret"),
  );

  return {
    manualUpiEnabled: map.has("MANUAL_UPI_ENABLED")
      ? map.get("MANUAL_UPI_ENABLED") !== "false"
      : DEFAULT_PAYMENT_SETTINGS.manualUpiEnabled,
    storeUpiId: map.get("STORE_UPI_ID")?.trim() || DEFAULT_PAYMENT_SETTINGS.storeUpiId,
    storeUpiName: map.get("STORE_UPI_NAME")?.trim() || DEFAULT_PAYMENT_SETTINGS.storeUpiName,
    storeUpiQrImage: map.get("STORE_UPI_QR_IMAGE")?.trim() || "",
    storeUpiInstructions:
      map.get("STORE_UPI_INSTRUCTIONS")?.trim() ||
      DEFAULT_PAYMENT_SETTINGS.storeUpiInstructions,
    razorpayEnabled,
    razorpayAvailable,
    razorpayActive,
    razorpayKeyId: razorpayActive ? razorpayKeyId : "",
    razorpayKeyIdMasked: razorpayAvailable ? maskRazorpayKeyId(razorpayKeyId) : "",
    razorpayMode,
    razorpayWebhookConfigured,
  };
}

/**
 * Updates payment settings in the `Setting` collection with upsert.
 */
export async function updateStorePaymentSettings(
  updates: Partial<
    Pick<
      StorePaymentSettings,
      | "manualUpiEnabled"
      | "razorpayEnabled"
      | "storeUpiId"
      | "storeUpiName"
      | "storeUpiQrImage"
      | "storeUpiInstructions"
    >
  >,
): Promise<void> {
  await connectDB();

  const operations: Array<{
    updateOne: {
      filter: { key: string };
      update: { $set: { value: string; description?: string } };
      upsert: true;
    };
  }> = [];

  if (updates.manualUpiEnabled !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "MANUAL_UPI_ENABLED" },
        update: {
          $set: {
            value: updates.manualUpiEnabled ? "true" : "false",
            description: "Toggle whether manual UPI payment method is active at checkout",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.razorpayEnabled !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "RAZORPAY_ENABLED" },
        update: {
          $set: {
            value: updates.razorpayEnabled ? "true" : "false",
            description: "Toggle whether Razorpay payment gateway is active at checkout",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.storeUpiId !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "STORE_UPI_ID" },
        update: {
          $set: {
            value: updates.storeUpiId.trim(),
            description: "Store primary UPI ID / Virtual Payment Address (e.g. malliandco@okaxis)",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.storeUpiName !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "STORE_UPI_NAME" },
        update: {
          $set: {
            value: updates.storeUpiName.trim(),
            description: "Store payee business name displayed in UPI apps",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.storeUpiQrImage !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "STORE_UPI_QR_IMAGE" },
        update: {
          $set: {
            value: updates.storeUpiQrImage.trim(),
            description: "Optional URL to store physical standee / scanner QR code image",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.storeUpiInstructions !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "STORE_UPI_INSTRUCTIONS" },
        update: {
          $set: {
            value: updates.storeUpiInstructions.trim(),
            description: "Instructions shown to customers at checkout for manual UPI payment",
          },
        },
        upsert: true,
      },
    });
  }

  if (operations.length > 0) {
    await Setting.bulkWrite(operations);
  }
}

/**
 * Reads storewide shipping charge configuration from MongoDB `Setting` collection.
 */
export async function getStoreShippingSettings(): Promise<StoreShippingSettings> {
  if (!process.env.MONGODB_URI && !process.env.MONGODB_DIRECT_URI) {
    return DEFAULT_SHIPPING_SETTINGS;
  }

  await connectDB();

  const keys = [
    "SHIPPING_ENABLED",
    "STANDARD_SHIPPING_PAISE",
    "FREE_SHIPPING_THRESHOLD_PAISE",
    "SHIPPING_DELIVERY_ESTIMATE",
    "SHIPPING_POLICY_NOTE",
    "EXPRESS_SHIPPING_ENABLED",
    "EXPRESS_SHIPPING_PAISE",
    "EXPRESS_DELIVERY_ESTIMATE",
  ];

  const docs = await Setting.find({ key: { $in: keys } }).lean();
  const map = new Map<string, string>();
  for (const doc of docs) {
    map.set(doc.key, doc.value);
  }

  const parsedStandard = map.has("STANDARD_SHIPPING_PAISE")
    ? Number.parseInt(map.get("STANDARD_SHIPPING_PAISE") || "", 10)
    : NaN;
  const parsedThreshold = map.has("FREE_SHIPPING_THRESHOLD_PAISE")
    ? Number.parseInt(map.get("FREE_SHIPPING_THRESHOLD_PAISE") || "", 10)
    : NaN;
  const parsedExpress = map.has("EXPRESS_SHIPPING_PAISE")
    ? Number.parseInt(map.get("EXPRESS_SHIPPING_PAISE") || "", 10)
    : NaN;

  return {
    shippingEnabled: map.has("SHIPPING_ENABLED")
      ? map.get("SHIPPING_ENABLED") !== "false"
      : DEFAULT_SHIPPING_SETTINGS.shippingEnabled,
    standardShippingPaise:
      Number.isInteger(parsedStandard) && parsedStandard >= 0
        ? parsedStandard
        : DEFAULT_SHIPPING_SETTINGS.standardShippingPaise,
    freeShippingThresholdPaise:
      Number.isInteger(parsedThreshold) && parsedThreshold >= 0
        ? parsedThreshold
        : DEFAULT_SHIPPING_SETTINGS.freeShippingThresholdPaise,
    estimatedDeliveryText:
      map.get("SHIPPING_DELIVERY_ESTIMATE")?.trim() ||
      DEFAULT_SHIPPING_SETTINGS.estimatedDeliveryText,
    shippingPolicyNote: map.has("SHIPPING_POLICY_NOTE")
      ? (map.get("SHIPPING_POLICY_NOTE") || "").trim()
      : DEFAULT_SHIPPING_SETTINGS.shippingPolicyNote,
    expressShippingEnabled: map.has("EXPRESS_SHIPPING_ENABLED")
      ? map.get("EXPRESS_SHIPPING_ENABLED") === "true"
      : DEFAULT_SHIPPING_SETTINGS.expressShippingEnabled,
    expressShippingPaise:
      Number.isInteger(parsedExpress) && parsedExpress >= 0
        ? parsedExpress
        : DEFAULT_SHIPPING_SETTINGS.expressShippingPaise,
    expressDeliveryText:
      map.get("EXPRESS_DELIVERY_ESTIMATE")?.trim() ||
      DEFAULT_SHIPPING_SETTINGS.expressDeliveryText,
  };
}

/**
 * Updates storewide shipping settings in MongoDB `Setting` collection.
 */
export async function updateStoreShippingSettings(
  updates: Partial<StoreShippingSettings>,
): Promise<void> {
  await connectDB();

  const operations: Array<{
    updateOne: {
      filter: { key: string };
      update: { $set: { value: string; description?: string } };
      upsert: true;
    };
  }> = [];

  if (updates.shippingEnabled !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "SHIPPING_ENABLED" },
        update: {
          $set: {
            value: updates.shippingEnabled ? "true" : "false",
            description: "Toggle whether standard shipping charges apply or shipping is free storewide",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.standardShippingPaise !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "STANDARD_SHIPPING_PAISE" },
        update: {
          $set: {
            value: String(Math.max(0, Math.round(updates.standardShippingPaise))),
            description: "Standard shipping charge in integer paise",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.freeShippingThresholdPaise !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "FREE_SHIPPING_THRESHOLD_PAISE" },
        update: {
          $set: {
            value: String(Math.max(0, Math.round(updates.freeShippingThresholdPaise))),
            description: "Minimum subtotal in integer paise for complimentary free shipping",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.estimatedDeliveryText !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "SHIPPING_DELIVERY_ESTIMATE" },
        update: {
          $set: {
            value: updates.estimatedDeliveryText.trim(),
            description: "Estimated shipping delivery window displayed on storefront",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.shippingPolicyNote !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "SHIPPING_POLICY_NOTE" },
        update: {
          $set: {
            value: updates.shippingPolicyNote.trim(),
            description: "Storefront shipping charge details note",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.expressShippingEnabled !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "EXPRESS_SHIPPING_ENABLED" },
        update: {
          $set: {
            value: updates.expressShippingEnabled ? "true" : "false",
            description: "Toggle whether express priority delivery is available at checkout",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.expressShippingPaise !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "EXPRESS_SHIPPING_PAISE" },
        update: {
          $set: {
            value: String(Math.max(0, Math.round(updates.expressShippingPaise))),
            description: "Express priority delivery fee in integer paise",
          },
        },
        upsert: true,
      },
    });
  }

  if (updates.expressDeliveryText !== undefined) {
    operations.push({
      updateOne: {
        filter: { key: "EXPRESS_DELIVERY_ESTIMATE" },
        update: {
          $set: {
            value: updates.expressDeliveryText.trim(),
            description: "Estimated delivery timeline for express priority delivery",
          },
        },
        upsert: true,
      },
    });
  }

  if (operations.length > 0) {
    await Setting.bulkWrite(operations);
  }
}

