import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { syncOrderPointsWorkflow } from "../workflows/sync-order-points";

// Orders that changed in the last 3 days
const CHANGED_ORDERS = `
  select distinct "order".id
  from "order"
  left join order_fulfillment link on link.order_id = "order".id and link.deleted_at is null
  left join fulfillment on fulfillment.id = link.fulfillment_id
  left join "return" on "return".order_id = "order".id
  where "order".deleted_at is null and (
    "order".canceled_at > now() - interval '3 days'
    or fulfillment.delivered_at > now() - interval '3 days'
    or "return".received_at > now() - interval '3 days'
  )
`;

/** Gives the points of events that got lost, for example when the server restarted. */
export default async function syncLoyaltyPointsJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const { rows } = await container
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)
    .raw<{ rows: { id: string }[] }>(CHANGED_ORDERS);
  for (const { id } of rows) {
    try {
      await syncOrderPointsWorkflow(container).run({ input: { order_id: id } });
    } catch (error) {
      logger.error(`Updating the points of order ${id} failed: ${(error as Error).message}`);
    }
  }
}

export const config = {
  name: "sync-loyalty-points",
  schedule: "30 * * * *",
};
