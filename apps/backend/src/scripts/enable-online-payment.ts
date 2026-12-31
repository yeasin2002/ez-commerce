import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows";
import { SSLCOMMERZ_PROVIDER } from "../workflows/start-online-payment";

/**
 * Offers online payment in the regions that sell in taka. Does nothing without SSLCommerz or when
 * it is offered already, so it is safe to run again: pnpm payments:enable
 */
export default async function enableOnlinePayment({ container }: Pick<ExecArgs, "container">) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const { data: providers } = await query.graph({
    entity: "payment_provider",
    fields: ["id"],
    filters: { id: SSLCOMMERZ_PROVIDER, is_enabled: true },
  });
  if (!providers.length) {
    logger.info("Online payment is not set up: SSLCOMMERZ_STORE_ID is empty.");
    return;
  }

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "payment_providers.id"],
    filters: { currency_code: "bdt" },
  });
  for (const region of regions) {
    const current = (region.payment_providers ?? []).flatMap((provider) => provider?.id ?? []);
    if (current.includes(SSLCOMMERZ_PROVIDER)) {
      logger.info(`Online payment is already on in ${region.name}.`);
      continue;
    }
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: region.id },
        update: { payment_providers: [...current, SSLCOMMERZ_PROVIDER] },
      },
    });
    logger.info(`Online payment is now on in ${region.name}.`);
  }
}
