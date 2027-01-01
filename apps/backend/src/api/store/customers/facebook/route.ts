import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { connectFacebookCustomerWorkflow } from "../../../../workflows/connect-facebook-customer";

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await connectFacebookCustomerWorkflow(req.scope).run({
    input: { auth_identity_id: req.auth_context.auth_identity_id },
  });

  return res.status(200).json({ password_removed: false });
}
