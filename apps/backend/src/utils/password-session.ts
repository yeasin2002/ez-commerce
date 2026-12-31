import {
  AuthenticatedMedusaRequest,
  getAuthContextFromJwtToken,
  isTokenIssuedBeforeCredentialsUpdate,
  MedusaNextFunction,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";

export const PASSWORD_PROVIDER = "emailpass";

type AuthContext = AuthenticatedMedusaRequest["auth_context"];

/**
 * The auth identity that holds the account's password. A Google login has an identity of its own,
 * which points to the password one when both belong to the same customer.
 */
export const passwordIdentityId = ({ app_metadata, auth_identity_id }: AuthContext) =>
  (app_metadata?.password_identity_id as string | undefined) ?? auth_identity_id;

/**
 * Medusa ends cookie sessions after a password change, but accepts older bearer tokens until they
 * expire. This treats such a token like an expired one.
 */
export const rejectOldTokens = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  const { http } = req.scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig;
  // Medusa has already read the token on /store and /admin, but not on /auth
  const authContext: AuthContext | null = req.auth_context?.auth_identity_id
    ? req.auth_context
    : getAuthContextFromJwtToken(
        req.headers.authorization,
        http.jwtSecret!,
        ["bearer"],
        ["*"],
        http.jwtPublicKey,
        http.jwtVerifyOptions ?? http.jwtOptions
      );
  if (!authContext?.auth_identity_id) return next();

  const authService = req.scope.resolve(Modules.AUTH);
  const [providerIdentity] = await authService.listProviderIdentities(
    { auth_identity_id: passwordIdentityId(authContext), provider: PASSWORD_PROVIDER },
    { take: 1 }
  );
  const isOld = await isTokenIssuedBeforeCredentialsUpdate(authService, {
    authContext,
    authProvider: PASSWORD_PROVIDER,
    providerIdentity,
  });
  if (!isOld) return next();

  // Public store routes keep working, and routes that need a customer answer 401 themselves
  delete req.headers.authorization;
  if (req.auth_context && !req.originalUrl.startsWith("/store")) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  delete (req as Partial<AuthenticatedMedusaRequest>).auth_context;
  return next();
};
