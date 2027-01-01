import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { ONLINE_PAYMENT_MODULE } from "../modules/online_payment";
import OnlinePaymentModuleService from "../modules/online_payment/service";
import { confirmOnlinePaymentWorkflow } from "../workflows/confirm-online-payment";

const MINUTE_MS = 60 * 1000;
/** A later notification of the gateway is still accepted */
const EXPIRES_AFTER_MS = 6 * 60 * MINUTE_MS;

/** Finds payments whose notification never arrived and whose customer never came back. */
export default async function confirmOnlinePayments(container: MedusaContainer) {
  const service = container.resolve<OnlinePaymentModuleService>(ONLINE_PAYMENT_MODULE);
  if (!service.isEnabled) return;

  const list = (status: "paid" | "pending") =>
    service.listOnlinePayments(
      { status, created_at: { $lt: new Date(Date.now() - 5 * MINUTE_MS) } },
      { take: 200, order: { updated_at: "ASC" } }
    );
  // Money that waits for its order comes first
  const open = [...(await list("paid")), ...(await list("pending"))];
  for (const { id, tran_id, created_at } of open) {
    try {
      // To the end of the line, also when the check fails
      await service.updateOnlinePayments({ id, updated_at: new Date() } as { id: string });
      const { result } = await confirmOnlinePaymentWorkflow(container).run({
        input: { tran_id, is_scheduled: true },
      });
      if (
        result.status === "pending" &&
        new Date(created_at).getTime() < Date.now() - EXPIRES_AFTER_MS
      ) {
        await service.updateOnlinePayments({ id, status: "expired" });
      }
    } catch (error) {
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`Checking online payment ${tran_id} failed: ${(error as Error).message}`);
    }
  }
}

export const config = {
  name: "confirm-online-payments",
  schedule: "*/10 * * * *",
};
