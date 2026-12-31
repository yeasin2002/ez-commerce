import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { EventData, RETRYABLE_EVENTS } from "../emails/build";
import { sendEventEmails } from "../emails/send";
import { failStuckEmailsWorkflow } from "../workflows/fail-stuck-emails";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Sends the emails that failed in the last day again. Older ones stay recorded as failed. */
export default async function retryEmails(container: MedusaContainer) {
  await failStuckEmailsWorkflow(container).run();

  const failed = await container.resolve(Modules.NOTIFICATION).listNotifications(
    {
      channel: "email",
      trigger_type: RETRYABLE_EVENTS,
      created_at: { $gte: new Date(Date.now() - DAY_MS).toISOString() },
      // Works, but is missing from the type
      ...{ status: "failure" },
    },
    { take: 100, order: { created_at: "ASC" } }
  );

  // One event can have an email to the customer and one to the store
  const events = new Map(failed.map((email) => [`${email.trigger_type}:${email.resource_id}`, email]));
  for (const { trigger_type, data } of events.values()) {
    try {
      await sendEventEmails(container, trigger_type as string, data as EventData);
    } catch (error) {
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`Retrying the ${trigger_type} email failed: ${(error as Error).message}`);
    }
  }
}

export const config = {
  name: "retry-emails",
  schedule: "*/30 * * * *",
};
