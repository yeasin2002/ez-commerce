import { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

const WINDOW_MINUTES = 15;
const WINDOW_MS = WINDOW_MINUTES * 60 * 1000;

type RateLimitOptions = {
  /** Requests allowed per key in 15 minutes */
  max: number;
  /**
   * What the requests are counted by. Use an account, email or order rather than the IP address,
   * because the storefront sends every request from its own server.
   */
  getKeys: (req: MedusaRequest) => (string | undefined)[];
  /** Start counting again after a successful request */
  resetOnSuccess?: boolean;
};

export const rateLimit = ({ max, getKeys, resetOnSuccess }: RateLimitOptions) => {
  // Kept in memory, so every server process counts on its own.
  const attempts = new Map<string, { count: number; expiresAt: number }>();

  return (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const now = Date.now();
    for (const [key, { expiresAt }] of attempts) {
      if (expiresAt <= now) attempts.delete(key);
    }

    const keys = getKeys(req).filter((key): key is string => !!key);
    if (keys.some((key) => (attempts.get(key)?.count ?? 0) >= max)) {
      return res.status(429).json({
        type: "too_many_requests",
        message: `Too many attempts. Please try again in ${WINDOW_MINUTES} minutes.`,
      });
    }

    // Counted up front, so parallel requests can't get around the limit
    for (const key of keys) {
      const { count, expiresAt } = attempts.get(key) ?? { count: 0, expiresAt: now + WINDOW_MS };
      attempts.set(key, { count: count + 1, expiresAt });
    }
    if (resetOnSuccess) {
      res.on("finish", () => {
        if (res.statusCode < 300) keys.forEach((key) => attempts.delete(key));
      });
    }
    return next();
  };
};
