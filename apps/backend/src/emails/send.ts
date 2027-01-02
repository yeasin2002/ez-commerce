import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { setTimeout } from "timers/promises";
import { UNCONFIRMED } from "../modules/smtp/service";
import { sendEmailsWorkflow } from "../workflows/send-emails";
import { buildEmails, EventData, RETRYABLE_EVENTS } from "./build";

export const isEmailEnabled = () => !!process.env.SMTP_HOST;

/**
 * Sends the emails of an event. An email that was already sent is skipped, so an event may
 * arrive twice. Medusa records every email as a notification with its status. The result is
 * "skipped" when there is nobody to email, and "unconfirmed" when the email may have left.
 */
export const sendEventEmails = async (
  container: MedusaContainer,
  event: string,
  data: EventData,
  retryDelays: number[] = []
): Promise<"sent" | "failed" | "skipped" | "unconfirmed"> => {
  // Staff can switch the customer's email off when they ship an order
  if (data.no_notification) return "skipped";

  const { id, messages } = await buildEmails(container, event, data);
  const input = messages.flatMap(({ template, to, replyTo, oneClickUnsubscribe, content }) =>
    to
      ? [
          {
            to,
            channel: "email",
            template,
            // Not saved, unlike `data`: it can hold a reset link or a code
            content,
            data: RETRYABLE_EVENTS.includes(event) ? data : {},
            provider_data:
              replyTo || oneClickUnsubscribe
                ? { reply_to: replyTo, one_click_unsubscribe: oneClickUnsubscribe }
                : undefined,
            trigger_type: event,
            resource_id: id,
            idempotency_key: `${event}:${id}:${template}`,
          },
        ]
      : []
  );
  if (!input.length) return "skipped";

  // One at a time per event, or two deliveries could both send
  return container.resolve(Modules.LOCKING).execute(
    `email:${event}:${id}`,
    async () => {
      for (const delay of [...retryDelays, null]) {
        const { errors } = await sendEmailsWorkflow(container).run({ input, throwOnError: false });
        if (!errors.length) return "sent";
        if (delay === null) {
          container
            .resolve(ContainerRegistrationKeys.LOGGER)
            .error(`Sending the ${event} email failed: ${errors[0].error?.message}`);
          return errors[0].error?.message?.includes(UNCONFIRMED) ? "unconfirmed" : "failed";
        }
        await setTimeout(delay);
      }
      return "failed";
    },
    { timeout: 120 }
  );
};
