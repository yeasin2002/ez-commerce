import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { changeCustomerPasswordWorkflow } from "../../../../../workflows/change-customer-password";
import { ChangePasswordSchema } from "./middlewares";

export async function POST(
  req: AuthenticatedMedusaRequest<ChangePasswordSchema>,
  res: MedusaResponse
) {
  const { current_password, new_password } = req.validatedBody;

  await changeCustomerPasswordWorkflow(req.scope).run({
    input: {
      auth_identity_id: req.auth_context.auth_identity_id,
      current_password,
      new_password,
    },
  });

  return res.status(200).json({ success: true });
}
