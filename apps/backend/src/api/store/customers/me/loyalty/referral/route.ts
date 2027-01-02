import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { addReferralWorkflow } from "../../../../../../workflows/add-referral";
import { AddReferralSchema } from "../middlewares";

export async function POST(
  req: AuthenticatedMedusaRequest<AddReferralSchema>,
  res: MedusaResponse
) {
  await addReferralWorkflow(req.scope).run({
    input: { customer_id: req.auth_context.actor_id, code: req.validatedBody.code },
  });

  return res.status(200).json({ success: true });
}
