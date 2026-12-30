import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { requestCustomerReturnWorkflow } from "../../../../../../../workflows/request-customer-return";
import { RequestReturnSchema } from "../../middlewares";

export async function POST(
  req: AuthenticatedMedusaRequest<RequestReturnSchema>,
  res: MedusaResponse
) {
  const { result } = await requestCustomerReturnWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      order_id: req.params.id,
      customer_id: req.auth_context.actor_id,
    },
  });

  return res.status(200).json({ return: result });
}
