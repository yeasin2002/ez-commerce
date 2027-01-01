import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { removeCustomerLoginsWorkflow } from "../workflows/remove-customer-logins";

export default async function deletedCustomerLogins({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  await removeCustomerLoginsWorkflow(container).run({ input: { customer_id: data.id } });
}

export const config: SubscriberConfig = { event: "customer.deleted" };
