import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { syncOrderPointsWorkflow } from "../workflows/sync-order-points";

export default async function loyaltyPoints({
  event: { name, data },
  container,
}: SubscriberArgs<{ id: string; order_id?: string }>) {
  let order_id: string | undefined = data.order_id ?? data.id;
  if (name === "delivery.created") {
    const {
      data: [link],
    } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "order_fulfillment",
      fields: ["order_id"],
      filters: { fulfillment_id: data.id },
    });
    order_id = link?.order_id;
  }
  if (order_id) await syncOrderPointsWorkflow(container).run({ input: { order_id } });
}

export const config: SubscriberConfig = {
  event: ["delivery.created", "order.return_received", "order.canceled"],
};
