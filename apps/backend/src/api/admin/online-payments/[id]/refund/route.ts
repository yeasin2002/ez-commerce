import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refundOnlinePaymentWorkflow } from "../../../../../workflows/refund-online-payment";
import { RefundOnlinePaymentSchema } from "../../middlewares";

export async function POST(
  req: AuthenticatedMedusaRequest<RefundOnlinePaymentSchema>,
  res: MedusaResponse
) {
  const { result } = await refundOnlinePaymentWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      id: req.params.id,
      refunded_by: req.auth_context.actor_id,
    },
  });

  return res.status(200).json({ online_payment: result });
}
