import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, generateJwtToken } from "@medusajs/framework/utils";
import { passwordIdentityId } from "../../../../../utils/password-session";
import { changeCustomerPasswordWorkflow } from "../../../../../workflows/change-customer-password";
import { ChangePasswordSchema } from "./middlewares";

export async function POST(
  req: AuthenticatedMedusaRequest<ChangePasswordSchema>,
  res: MedusaResponse
) {
  const { current_password, new_password } = req.validatedBody;

  await changeCustomerPasswordWorkflow(req.scope).run({
    input: {
      auth_identity_id: passwordIdentityId(req.auth_context),
      current_password,
      new_password,
    },
  });

  // Older tokens stop working now, so the browser that changed the password gets a new one
  const { http } = req.scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig;
  const { iat, exp, ...claims } = req.auth_context as typeof req.auth_context & { exp?: number };
  const token = generateJwtToken(claims, {
    secret: http.jwtSecret,
    expiresIn: http.jwtExpiresIn,
    jwtOptions: http.jwtOptions,
  });

  return res.status(200).json({ success: true, token });
}
