import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { isEmailEnabled } from "../emails/send";
import { sendWaitingEmails } from "../emails/outbox";
import { getVariantStock } from "../utils/variant-stock";

const VARIANTS_PER_CHECK = 100;

/** Emails the people who wait for a sold-out option that can be bought again. */
export default async function sendStockAlerts(container: MedusaContainer) {
  if (!isEmailEnabled()) return;

  // Counts the stock itself: orders, returns and staff change it in many ways without one event
  const wanted: { sales_channel_id: string; variant_id: string }[] = await container
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)("stock_alert")
    .distinct("sales_channel_id", "variant_id")
    .where({ status: "pending" });

  const channels = new Map<string, string[]>();
  for (const { sales_channel_id, variant_id } of wanted) {
    channels.set(sales_channel_id, [...(channels.get(sales_channel_id) ?? []), variant_id]);
  }

  for (const [channel, variantIds] of channels) {
    for (let start = 0; start < variantIds.length; start += VARIANTS_PER_CHECK) {
      const ids = variantIds.slice(start, start + VARIANTS_PER_CHECK);
      const stock = await getVariantStock(container, ids, channel);
      const restocked = ids.filter((id) => stock.get(id) === "in_stock");
      if (!restocked.length) continue;
      await sendWaitingEmails(container, {
        table: "stock_alert",
        event: "stock_alert.restocked",
        limit: 200,
        where: { sales_channel_id: [channel], variant_id: restocked },
      });
    }
  }
}

export const config = {
  name: "send-stock-alerts",
  schedule: "*/10 * * * *",
};
