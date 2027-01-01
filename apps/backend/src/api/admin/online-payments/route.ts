import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ONLINE_PAYMENT_MODULE } from "../../../modules/online_payment";
import OnlinePaymentModuleService from "../../../modules/online_payment/service";
import { AdminListOnlinePaymentsSchema } from "./middlewares";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { limit, offset, ...filters } = req.validatedQuery as AdminListOnlinePaymentsSchema;
  const service = req.scope.resolve<OnlinePaymentModuleService>(ONLINE_PAYMENT_MODULE);
  const [online_payments, count] = await service.listAndCountOnlinePayments(filters, {
    take: limit,
    skip: offset,
    order: { created_at: "DESC" },
  });

  return res.status(200).json({
    online_payments,
    count,
    limit,
    offset,
    is_enabled: service.isEnabled,
    is_test_mode: service.isTestMode,
  });
}
