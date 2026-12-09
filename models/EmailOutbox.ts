import mongoose, { Schema, Document, Model } from "mongoose";

export const EMAIL_TEMPLATE_KEYS = [
  "ORDER_PAID_CUSTOMER",
  "ORDER_PAID_ADMIN",
  "ORDER_STATUS_CUSTOMER",
  "ORDER_TRACKING_CUSTOMER",
  "UPI_SUBMITTED_ADMIN",
  "WELCOME_CUSTOMER",
  "OFFER_CUSTOMER",
] as const;

export type EmailTemplateKey = (typeof EMAIL_TEMPLATE_KEYS)[number];
export type EmailOutboxStatus = "QUEUED" | "PROCESSING" | "SENT" | "FAILED" | "SKIPPED";

export interface IEmailOutbox extends Document {
  idempotencyKey: string;
  template: EmailTemplateKey;
  recipientEmail: string;
  recipientName?: string;
  payload: Record<string, unknown>;
  status: EmailOutboxStatus;
  attempts: number;
  nextAttemptAt: Date;
  expiresAt?: Date;
  lockedAt?: Date;
  messageId?: string;
  sentAt?: Date;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EmailOutboxSchema = new Schema<IEmailOutbox>(
  {
    idempotencyKey: { type: String, required: true, unique: true, trim: true },
    template: { type: String, enum: EMAIL_TEMPLATE_KEYS, required: true },
    recipientEmail: { type: String, required: true, trim: true, lowercase: true },
    recipientName: { type: String, trim: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ["QUEUED", "PROCESSING", "SENT", "FAILED", "SKIPPED"], default: "QUEUED", index: true },
    attempts: { type: Number, default: 0, min: 0 },
    nextAttemptAt: { type: Date, default: Date.now, index: true },
    expiresAt: { type: Date },
    lockedAt: { type: Date },
    messageId: { type: String, trim: true },
    sentAt: { type: Date },
    lastError: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);

EmailOutboxSchema.index({ status: 1, nextAttemptAt: 1, createdAt: 1 });
EmailOutboxSchema.index({ status: 1, lockedAt: 1 });

export const EmailOutbox: Model<IEmailOutbox> =
  mongoose.models.EmailOutbox || mongoose.model<IEmailOutbox>("EmailOutbox", EmailOutboxSchema);

export default EmailOutbox;
