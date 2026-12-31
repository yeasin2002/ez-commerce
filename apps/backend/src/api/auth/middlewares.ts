import {
  authenticate,
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MiddlewareRoute,
} from "@medusajs/framework/http";
import { rejectOldTokens } from "../../utils/password-session";
import { rateLimit } from "../../utils/rate-limit";

/** Stops password guessing */
export const limitPasswordAttempts = rateLimit({
  max: 10,
  resetOnSuccess: true,
  getKeys: (req: MedusaRequest) => {
    const { email } = (req.body ?? {}) as { email?: unknown };
    return [
      typeof email === "string"
        ? email.trim().toLowerCase()
        : (req as AuthenticatedMedusaRequest).auth_context?.auth_identity_id,
    ];
  },
});

/** Stops flooding someone's inbox with reset links or codes */
const limitAuthEmails = rateLimit({
  max: 5,
  getKeys: (req: MedusaRequest) => {
    const { identifier, entity_id } = (req.body ?? {}) as Record<string, unknown>;
    const email = identifier ?? entity_id;
    return [typeof email === "string" ? email.trim().toLowerCase() : undefined];
  },
});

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
  ...[
    "/auth/customer/emailpass",
    "/auth/user/emailpass",
    "/store/customers/me/password",
  ].map((matcher) => ({
    matcher,
    method: "POST" as const,
    middlewares: [limitPasswordAttempts],
  })),
  ...[
    "/auth/customer/emailpass/reset-password",
    "/auth/user/emailpass/reset-password",
    "/auth/verification/request",
  ].map((matcher) => ({
    matcher,
    method: "POST" as const,
    middlewares: [limitAuthEmails],
  })),
];
