import {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http";

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

// Kept in memory, so every server process counts on its own.
const attempts = new Map<string, { count: number; expiresAt: number }>();

const removeExpired = (now: number) => {
  for (const [account, { expiresAt }] of attempts) {
    if (expiresAt <= now) attempts.delete(account);
  }
};

/**
 * Stops password guessing. Counts per account rather than per IP address,
 * because the storefront sends every login from its own server.
 */
export const limitPasswordAttempts = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  const { email } = (req.body ?? {}) as { email?: unknown };
  const account =
    typeof email === "string"
      ? email.trim().toLowerCase()
      : (req as AuthenticatedMedusaRequest).auth_context?.auth_identity_id;
  if (!account) return next();

  const now = Date.now();
  removeExpired(now);
  const entry = attempts.get(account) ?? { count: 0, expiresAt: now + WINDOW_MS };

  if (entry.count >= MAX_ATTEMPTS) {
    return res.status(429).json({
      type: "too_many_requests",
      message: "Too many attempts. Please try again in 15 minutes.",
    });
  }

  // Counted up front, so parallel requests can't get around the limit
  attempts.set(account, { ...entry, count: entry.count + 1 });
  res.on("finish", () => {
    if (res.statusCode < 300) attempts.delete(account);
  });
  return next();
};

export const authMiddlewares: MiddlewareRoute[] = [
  "/auth/customer/emailpass",
  "/auth/user/emailpass",
  "/store/customers/me/password",
].map((matcher) => ({
  matcher,
  method: "POST",
  middlewares: [limitPasswordAttempts],
}));
