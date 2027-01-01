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

const isFromBeforePasswordChange = async (
  scope: AuthenticatedMedusaRequest["scope"],
  authContext: AuthContext | null | undefined
) => {
  if (!authContext?.auth_identity_id) return false;
  const authService = scope.resolve(Modules.AUTH);
  const [providerIdentity] = await authService.listProviderIdentities(
    { auth_identity_id: passwordIdentityId(authContext), provider: PASSWORD_PROVIDER },
    { take: 1 }
  );
  return isTokenIssuedBeforeCredentialsUpdate(authService, {
    authContext,
    authProvider: PASSWORD_PROVIDER,
    providerIdentity,
  });
};

/**
 * After a password change Medusa ends the cookie sessions of password logins, but not those of
 * Google logins, and it accepts older bearer tokens until they expire. This treats both like
 * expired ones.
 */
export const rejectOldTokens = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  const { http } = req.scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig;
  const token = getAuthContextFromJwtToken(
    req.headers.authorization,
    http.jwtSecret!,
    ["bearer"],
    ["*"],
    http.jwtPublicKey,
    http.jwtVerifyOptions ?? http.jwtOptions
  );
  const isSessionOld = await isFromBeforePasswordChange(req.scope, req.session?.auth_context);
  const isTokenOld = await isFromBeforePasswordChange(req.scope, token);
  if (isSessionOld) delete req.session.auth_context;
  if (isTokenOld) delete req.headers.authorization;
  if (!isSessionOld && !isTokenOld) return next();

  // Medusa has already read the session or token on /store and /admin, but not on /auth
  if (!(await isFromBeforePasswordChange(req.scope, req.auth_context))) return next();

  // Public store routes keep working, and routes that need a customer answer 401 themselves
  if (!req.originalUrl.startsWith("/store")) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  delete (req as Partial<AuthenticatedMedusaRequest>).auth_context;
  return next();
};
