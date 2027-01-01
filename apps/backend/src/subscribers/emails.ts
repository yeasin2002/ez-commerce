import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import type { MedusaContainer } from "@medusajs/framework/types";
import { adminPasswordResetLink, type EventData } from "../emails/build";
import { passwordResetLink } from "../emails/links";
import { isEmailEnabled, sendEventEmails } from "../emails/send";

/** Lets developers finish a password reset or verification without an email server. */
const printSecret = (container: MedusaContainer, data: EventData) => {
  const { entity_id, actor_type, token, code, metadata } = data;
  if (token) {
    const country = (metadata as { country_code?: unknown } | undefined)?.country_code;
    const link =
      actor_type === "customer"
        ? passwordResetLink(token as string, country)
        : adminPasswordResetLink(container, token as string);
    console.log(`\n[Email is off] Password reset for ${entity_id}:\n${link}\n`);
  }
  if (code) console.log(`\n[Email is off] Verification code for ${entity_id}:\n${code}\n`);
};

export default async function emailSubscriber({
  event: { name, data },
  container,
}: SubscriberArgs<EventData>) {
  if (!isEmailEnabled() && process.env.NODE_ENV !== "production") printSecret(container, data);
  await sendEventEmails(container, name, data, [2_000, 10_000]);
}

export const config: SubscriberConfig = {
  event: [
    "order.placed",
    "order.canceled",
    "order.return_requested",
    "shipment.created",
    "delivery.created",
    "contact.message_created",
    "auth.password_reset",
    "auth.verification_requested",
  ],
};
