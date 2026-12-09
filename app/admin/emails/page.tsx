import type { Metadata } from "next";
import { EmailOutboxManager } from "@/components/admin/EmailOutboxManager";

export const metadata: Metadata = { title: "Email Delivery | Admin | Malli & Co." };

export default function EmailDeliveryPage() {
  return <EmailOutboxManager />;
}
