import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";

jest.setTimeout(240 * 1000);

// Needs an empty Redis server that nothing else uses, for example:
// podman run --rm -d -p 6390:6379 redis:7-alpine
// TEST_REDIS_URL=redis://localhost:6390 pnpm test:integration:http redis
const redisUrl = process.env.TEST_REDIS_URL;

/** The limiter as another server process has it: same code, separate memory. */
const startServer = (max: number) => {
  let limit: any;
  jest.isolateModules(() => {
    const { rateLimit } = require("../../src/utils/rate-limit");
    limit = rateLimit({ max, resetOnSuccess: true, getKeys: (req: any) => [req.key] });
  });
  return async (scope: unknown, key: string, statusCode = 401) => {
    let status = 0;
    const listeners: (() => void)[] = [];
    const res = {
      statusCode,
      on: (_: string, listener: () => void) => listeners.push(listener),
      status: (code: number) => ({ json: () => (status = code) }),
    };
    await limit({ scope, key }, res, () => (status = 200));
    listeners.forEach((listener) => listener());
    return status;
  };
};

if (!redisUrl) {
  it.skip("needs TEST_REDIS_URL", () => {});
} else {
  medusaIntegrationTestRunner({
    env: { REDIS_URL: redisUrl },
    testSuite: ({ getContainer }) => {
      beforeAll(() => (process.env.REDIS_URL = redisUrl));
      afterAll(() => (process.env.REDIS_URL = ""));
      const key = () => `buyer-${Math.random()}@example.com`;

      it("runs events, locks and cached values through Redis", async () => {
        const container = getContainer();
        const received = new Promise((resolve) =>
          container.resolve(Modules.EVENT_BUS).subscribe("platform.test", async ({ data }) => resolve(data))
        );
        await container
          .resolve(Modules.EVENT_BUS)
          .emit({ name: "platform.test", data: { ok: true } });
        expect(await received).toEqual({ ok: true });

        expect(container.resolve(Modules.EVENT_BUS).constructor.name).toBe("RedisEventBusService");
        const caching = container.resolve(Modules.CACHING);
        await caching.set({ key: "platform", data: { a: 1 }, ttl: 5, tags: [], providers: ["caching-redis"] });
        expect(await caching.get({ key: "platform", providers: ["caching-redis"] })).toEqual({ a: 1 });
        const locked = await container
          .resolve(Modules.LOCKING)
          .execute("platform", async () => "done", { provider: "locking-redis" });
        expect(locked).toBe("done");
      });

      it("counts attempts of several servers together", async () => {
        const [first, second] = [startServer(4), startServer(4)];
        const scope = getContainer();
        const email = key();
        const results = await Promise.all(
          [first, second, first, second, first, second].map((server) => server(scope, email))
        );
        expect(results.filter((status) => status === 200)).toHaveLength(4);
        expect(results.filter((status) => status === 429)).toHaveLength(2);
        expect(await first(scope, key())).toBe(200);
      });

      it("starts over on every server after a success", async () => {
        const [first, second] = [startServer(2), startServer(2)];
        const scope = getContainer();
        const email = key();
        await first(scope, email);
        expect(await second(scope, email, 200)).toBe(200);
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(await first(scope, email)).toBe(200);
      });

      it("keeps limiting in memory when Redis fails", async () => {
        const server = startServer(2);
        const warnings: string[] = [];
        const scope = {
          resolve: (name: string) => {
            if (name === ContainerRegistrationKeys.LOGGER) {
              return { warn: (message: string) => warnings.push(message) };
            }
            if (name === Modules.LOCKING) return { execute: () => new Promise(() => {}) };
            return {};
          },
        };
        const email = key();
        expect(await server(scope, email)).toBe(200);
        expect(await server(scope, email)).toBe(200);
        expect(await server(scope, email)).toBe(429);
        expect(warnings).toHaveLength(3);
      });
    },
  });
}
