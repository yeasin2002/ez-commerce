import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { checkCanceledOrderPaymentWorkflow } from "../workflows/refund-online-payment";

export default async function canceledOrderPayment({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await checkCanceledOrderPaymentWorkflow(container).run({ input: { order_id: data.id } });
}

export const config: SubscriberConfig = { event: "order.canceled" };
