import {
  authenticate,
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MiddlewareRoute,
} from "@medusajs/framework/http";
import { rejectOldTokens } from "../../utils/password-session";
import { rateLimit } from "../../utils/rate-limit";

const normalizeEmail = (email: unknown) =>
  typeof email === "string" ? email.trim().toLowerCase() : undefined;

const getEmail = (req: MedusaRequest) =>
  normalizeEmail((req.body as { email?: unknown } | undefined)?.email);

// Customers and staff are counted by separate limiters, so nobody can lock the owner out of the
// admin by failing customer logins with the same email address.

/** Stops guessing the password of a customer */
const limitCustomerPasswords = rateLimit({
  max: 10,
  resetOnSuccess: true,
  getKeys: (req) => [
    getEmail(req) ?? (req as AuthenticatedMedusaRequest).auth_context?.auth_identity_id,
  ],
});

/**
 * Stops guessing the password of staff. The admin logs in from the browser, so one visitor who
 * fails too often is stopped without stopping the owner.
 */
const limitStaffPasswordsByVisitor = rateLimit({
  max: 10,
  resetOnSuccess: true,
  getKeys: (req) => {
    const email = getEmail(req);
    return [email && `${req.ip} ${email}`];
  },
});

/** Slows down guessing from many addresses. Runs second, so stopped visitors don't count. */
const limitStaffPasswordsByEmail = rateLimit({
  max: 100,
  resetOnSuccess: true,
  getKeys: (req) => [getEmail(req)],
});

/** Stops flooding someone's inbox with reset links or codes */
const limitAuthEmails = () =>
  rateLimit({
    max: 5,
    getKeys: (req) => {
      const { identifier, entity_id } = (req.body ?? {}) as Record<string, unknown>;
      return [normalizeEmail(identifier ?? entity_id)];
    },
  });
const limitCustomerEmails = limitAuthEmails();
const limitStaffEmails = limitAuthEmails();

export const authMiddlewares: MiddlewareRoute[] = [
  ...["/store", "/admin", "/auth", "/rbac"].map((matcher) => ({
    matcher,
    middlewares: [rejectOldTokens],
  })),
  {
    matcher: "/store/customers/google",
    method: "POST",
    // A first Google login has no customer yet
    middlewares: [authenticate("customer", "bearer", { allowUnregistered: true })],
  },
  ...["/auth/customer/emailpass", "/store/customers/me/password"].map((matcher) => ({
    matcher,
    method: "POST" as const,
    middlewares: [limitCustomerPasswords],
  })),
  {
    matcher: "/auth/user/emailpass",
    method: "POST",
    middlewares: [limitStaffPasswordsByVisitor, limitStaffPasswordsByEmail],
  },
  ...["/auth/customer/emailpass/reset-password", "/auth/verification/request"].map((matcher) => ({
    matcher,
    method: "POST" as const,
    middlewares: [limitCustomerEmails],
  })),
  {
    matcher: "/auth/user/emailpass/reset-password",
    method: "POST",
    middlewares: [limitStaffEmails],
  },
];
