import {
  authenticate,
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MiddlewareRoute,
} from "@medusajs/framework/http";
import { PASSWORD_PROVIDER, rejectOldTokens } from "../../utils/password-session";
import { rateLimit } from "../../utils/rate-limit";

const normalizeEmail = (email: unknown) =>
  typeof email === "string" ? email.trim().toLowerCase() : undefined;

// Medusa accepts any actor type in the path, and checks the same passwords for all of them
const isCustomerPath = (req: MedusaRequest) => req.params.actor_type === "customer";

/** The email of a password login. Other providers, such as Google, have no password to guess. */
const getLoginEmail = (req: MedusaRequest) =>
  req.params.auth_provider === PASSWORD_PROVIDER
    ? normalizeEmail((req.body as { email?: unknown } | undefined)?.email)
    : undefined;

const getStaffLoginEmail = (req: MedusaRequest) =>
  isCustomerPath(req) ? undefined : getLoginEmail(req);

// Customers and staff are counted by separate limiters, so nobody can lock the owner out of the
// admin by failing customer logins with the same email address.

/** Stops guessing the password of a customer */
const limitCustomerPasswords = rateLimit({
  max: 10,
  resetOnSuccess: true,
  getKeys: (req) => [isCustomerPath(req) ? getLoginEmail(req) : undefined],
});

/** Stops guessing the current password with a stolen session */
const limitPasswordChanges = rateLimit({
  max: 10,
  resetOnSuccess: true,
  getKeys: (req) => [(req as AuthenticatedMedusaRequest).auth_context?.auth_identity_id],
});

/**
 * Stops guessing the password of staff. The admin logs in from the browser, so one visitor who
 * fails too often is stopped without stopping the owner.
 */
const limitStaffPasswordsByVisitor = rateLimit({
  max: 10,
  resetOnSuccess: true,
  getKeys: (req) => {
    const email = getStaffLoginEmail(req);
    return [email && `${req.ip} ${email}`];
  },
});

/** Slows down guessing from many addresses. Runs second, so stopped visitors don't count. */
const limitStaffPasswordsByEmail = rateLimit({
  max: 100,
  resetOnSuccess: true,
  getKeys: (req) => [getStaffLoginEmail(req)],
});

/** Stops flooding someone's inbox with reset links or codes */
const limitAuthEmails = (isForCustomers: boolean) =>
  rateLimit({
    max: 5,
    getKeys: (req) => {
      // The verification route has no actor type
      if ((isCustomerPath(req) || !req.params.actor_type) !== isForCustomers) return [];
      const { identifier, entity_id } = (req.body ?? {}) as Record<string, unknown>;
      return [normalizeEmail(identifier ?? entity_id)];
    },
  });
const limitCustomerEmails = limitAuthEmails(true);
const limitStaffEmails = limitAuthEmails(false);

export const authMiddlewares: MiddlewareRoute[] = [
  ...["/store", "/admin", "/auth", "/rbac"].map((matcher) => ({
    matcher,
    middlewares: [rejectOldTokens],
  })),
  ...["/store/customers/google", "/store/customers/facebook"].map((matcher) => ({
    matcher,
    method: "POST" as const,
    // A first login with Google or Facebook has no customer yet
    middlewares: [authenticate("customer", "bearer", { allowUnregistered: true })],
  })),
  {
    matcher: "/store/customers/me/password",
    method: "POST",
    middlewares: [limitPasswordChanges],
  },
  // The same parameters and methods as Medusa's routes. A fixed path would miss GET requests,
  // other actor types and encoded letters. Registering again also tells if a password is right.
  ...["/auth/:actor_type/:auth_provider", "/auth/:actor_type/:auth_provider/register"].map(
    (matcher) => ({
      matcher,
      method: ["GET" as const, "POST" as const],
      middlewares: [
        limitCustomerPasswords,
        limitStaffPasswordsByVisitor,
        limitStaffPasswordsByEmail,
      ],
    })
  ),
  ...["/auth/:actor_type/:auth_provider/reset-password", "/auth/verification/request"].map(
    (matcher) => ({
      matcher,
      method: "POST" as const,
      middlewares: [limitCustomerEmails, limitStaffEmails],
    })
  ),
];
