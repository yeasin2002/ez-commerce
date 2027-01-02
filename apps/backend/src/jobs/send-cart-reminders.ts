import type { MedusaContainer } from "@medusajs/framework/types";
import { sendWaitingEmails } from "../emails/outbox";
import { isEmailEnabled } from "../emails/send";
import { getReminderHours, planCartReminders } from "../utils/abandoned-carts";

/** Reminds shoppers who left an email address and products in their cart. */
export default async function sendCartReminders(container: MedusaContainer) {
  if (!isEmailEnabled() || !getReminderHours()) return;

  await planCartReminders(container);
  await sendWaitingEmails(container, {
    table: "cart_reminder",
    event: "cart.reminder",
    limit: 200,
  });
}

export const config = {
  name: "send-cart-reminders",
  schedule: "*/15 * * * *",
};
