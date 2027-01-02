import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { redeemPointsWorkflow } from "../../../../../../workflows/redeem-points";
import { RedeemPointsSchema } from "../middlewares";

export async function POST(
  req: AuthenticatedMedusaRequest<RedeemPointsSchema>,
  res: MedusaResponse
) {
  const { result } = await redeemPointsWorkflow(req.scope).run({
    input: { customer_id: req.auth_context.actor_id, points: req.validatedBody.points },
  });

  return res.status(200).json({ voucher: result });
}
