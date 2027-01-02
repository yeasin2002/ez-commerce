import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { sendWaitingEmails } from "../emails/outbox";
import { isEmailEnabled } from "../emails/send";

/** Email services refuse or block a sender that sends everything at once. */
const EMAILS_PER_MINUTE = 50;

export default async function sendNewsletters(container: MedusaContainer) {
  if (!isEmailEnabled()) return;

  await sendWaitingEmails(container, {
    table: "newsletter_delivery",
    event: "newsletter.delivery",
    limit: EMAILS_PER_MINUTE,
  });

  await container.resolve(ContainerRegistrationKeys.PG_CONNECTION).raw(`
    update newsletter set status = 'sent', updated_at = now()
    where status = 'sending' and not exists (
      select 1 from newsletter_delivery
      where newsletter_id = newsletter.id and status in ('pending', 'sending')
    )
  `);
}

export const config = {
  name: "send-newsletters",
  schedule: "* * * * *",
};
