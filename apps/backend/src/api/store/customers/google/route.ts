import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { connectGoogleCustomerWorkflow } from "../../../../workflows/connect-google-customer";

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await connectGoogleCustomerWorkflow(req.scope).run({
    input: { auth_identity_id: req.auth_context.auth_identity_id },
  });

  return res.status(200).json(result);
}
