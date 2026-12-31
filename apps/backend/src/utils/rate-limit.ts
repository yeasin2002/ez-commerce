import { createHash } from "node:crypto";
import { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";

const WINDOW_MINUTES = 15;
const WINDOW_MS = WINDOW_MINUTES * 60 * 1000;
const REDIS_TIMEOUT_MS = 3000;

type Attempts = { count: number; expiresAt: number };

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

const addAttempt = (current: Attempts | null | undefined, now: number): Attempts =>
  current && current.expiresAt > now
    ? { ...current, count: current.count + 1 }
    : { count: 1, expiresAt: now + WINDOW_MS };

const withTimeout = async <T>(work: Promise<T>): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Redis didn't answer in time")), REDIS_TIMEOUT_MS);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};

// Servers running the same code create their limiters in the same order, so the numbers match
let limiterCount = 0;

/** Counts in Redis when REDIS_URL is set, so several servers count together. Otherwise in memory. */
export const rateLimit = ({ max, getKeys, resetOnSuccess }: RateLimitOptions) => {
  const limiterId = ++limiterCount;
  const attempts = new Map<string, Attempts>();

  // Hashed, because the keys contain email addresses and phone numbers
  const sharedKey = (key: string) =>
    `rate-limit:${limiterId}:${createHash("sha256").update(key).digest("hex")}`;

  /** Both return false when the limit is reached. */
  const countInMemory = (keys: string[]) => {
    const now = Date.now();
    for (const [key, { expiresAt }] of attempts) {
      if (expiresAt <= now) attempts.delete(key);
    }
    if (keys.some((key) => (attempts.get(key)?.count ?? 0) >= max)) return false;
    for (const key of keys) attempts.set(key, addAttempt(attempts.get(key), now));
    return true;
  };

  const countInRedis = (scope: MedusaRequest["scope"], keys: string[]) => {
    const caching = scope.resolve(Modules.CACHING);
    const sharedKeys = [...new Set(keys)].map(sharedKey);

    return scope.resolve(Modules.LOCKING).execute(
      sharedKeys,
      async () => {
        const now = Date.now();
        const current = (await Promise.all(
          sharedKeys.map((key) => caching.get({ key }))
        )) as (Attempts | null)[];
        if (current.some((item) => item && item.expiresAt > now && item.count >= max)) return false;

        await Promise.all(
          sharedKeys.map((key, index) => {
            const data = addAttempt(current[index], now);
            return caching.set({
              key,
              data,
              ttl: Math.ceil((data.expiresAt - now) / 1000),
              tags: [],
            });
          })
        );
        return true;
      },
      { timeout: 2 }
    );
  };

  return async (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const keys = getKeys(req).filter((key): key is string => !!key);
    if (!keys.length) return next();
    const { scope } = req;

    // Counted up front, so parallel requests can't get around the limit
    let isAllowed: boolean;
    if (process.env.REDIS_URL) {
      try {
        isAllowed = await withTimeout(countInRedis(scope, keys));
      } catch (error) {
        scope
          .resolve(ContainerRegistrationKeys.LOGGER)
          .warn(`Counting attempts in memory, because Redis failed: ${(error as Error).message}`);
        isAllowed = countInMemory(keys);
      }
    } else {
      isAllowed = countInMemory(keys);
    }

    if (!isAllowed) {
      return res.status(429).json({
        type: "too_many_requests",
        message: `Too many attempts. Please try again in ${WINDOW_MINUTES} minutes.`,
      });
    }

    if (resetOnSuccess) {
      res.on("finish", () => {
        if (res.statusCode >= 300) return;
        keys.forEach((key) => attempts.delete(key));
        if (process.env.REDIS_URL) {
          const caching = scope.resolve(Modules.CACHING);
          // The count expires by itself when this fails
          Promise.all(keys.map((key) => caching.clear({ key: sharedKey(key) }))).catch(() => {});
        }
      });
    }
    return next();
  };
};
