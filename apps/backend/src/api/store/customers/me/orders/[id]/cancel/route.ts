import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { cancelCustomerOrderWorkflow } from "../../../../../../../workflows/cancel-customer-order";
import { CancelOrderSchema } from "../../middlewares";

export async function POST(
  req: AuthenticatedMedusaRequest<CancelOrderSchema>,
  res: MedusaResponse
) {
  const { result } = await cancelCustomerOrderWorkflow(req.scope).run({
    input: {
      order_id: req.params.id,
      customer_id: req.auth_context.actor_id,
      reason: req.validatedBody.reason,
    },
  });

  return res.status(200).json(result);
}
