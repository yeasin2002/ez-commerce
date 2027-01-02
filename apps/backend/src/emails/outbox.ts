import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { sendEventEmails } from "./send";

const MAX_ATTEMPTS = 3;
const RETRY_AFTER_MINUTES = 15;
const INTERRUPTED_AFTER_MINUTES = 30;

type Waiting = {
  /** Has the columns `status` and `attempts`, with the values of EMAIL_STATUSES */
  table: string;
  /** Built in build.ts from `{ id }`. It returns no messages when the email isn't needed any more. */
  event: string;
  limit: number;
  /** Only rows that have one of these values in these columns */
  where?: Record<string, string[]>;
};

/**
 * Sends the waiting emails of a table. Each row is sent at most once, also with several servers:
 * only one of them can change a row from pending to sending. A failed email gets three tries.
 * When a server stops while sending, or the mail server doesn't confirm the email, nobody knows
 * whether it left, so it isn't sent again.
 */
export const sendWaitingEmails = async (
  container: MedusaContainer,
  { table, event, limit, where = {} }: Waiting
) => {
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

  await db(table)
    .where({ status: "sending" })
    .where("updated_at", "<", minutesAgo(INTERRUPTED_AFTER_MINUTES))
    .update({ status: "failed", updated_at: new Date() });

  const waiting: { id: string }[] = await db(table)
    .select("id")
    .where({ status: "pending" })
    .whereNull("deleted_at")
    .where((query) =>
      query.where({ attempts: 0 }).orWhere("updated_at", "<", minutesAgo(RETRY_AFTER_MINUTES))
    )
    .modify((query) => {
      for (const [column, values] of Object.entries(where)) query.whereIn(column, values);
    })
    .orderBy("created_at")
    .limit(limit);

  for (const { id } of waiting) {
    const [claimed] = await db(table)
      .where({ id, status: "pending" })
      .update({ status: "sending", attempts: db.raw("attempts + 1"), updated_at: new Date() })
      .returning("attempts");
    if (!claimed) continue;

    let result: Awaited<ReturnType<typeof sendEventEmails>> = "failed";
    try {
      result = await sendEventEmails(container, event, { id });
    } catch (error) {
      logger.error(`Sending the ${event} email failed: ${(error as Error).message}`);
    }
    const isRetried = result === "failed" && Number(claimed.attempts) < MAX_ATTEMPTS;
    await db(table)
      .where({ id, status: "sending" })
      .update({
        status: isRetried ? "pending" : result === "unconfirmed" ? "failed" : result,
        updated_at: new Date(),
      });
  }
};
