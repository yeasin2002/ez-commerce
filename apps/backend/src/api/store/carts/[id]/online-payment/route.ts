import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { startOnlinePaymentWorkflow } from "../../../../../workflows/start-online-payment";
import { StartOnlinePaymentSchema } from "../../../online-payments/middlewares";

/** Opens a payment page, or returns the order when the cart turns out to be paid already */
export async function POST(req: MedusaRequest<StartOnlinePaymentSchema>, res: MedusaResponse) {
  const { result } = await startOnlinePaymentWorkflow(req.scope).run({
    input: { cart_id: req.params.id, country_code: req.validatedBody.country_code },
  });

  return res.status(200).json({
    order_id: result.order_id,
    redirect_url: result.redirect_url ?? null,
  });
}
