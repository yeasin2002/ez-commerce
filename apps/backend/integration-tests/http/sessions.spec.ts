import { generateJwtToken, Modules } from "@medusajs/framework/utils";
import { createApiKeysWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";

jest.setTimeout(240 * 1000);

const PASSWORD = "supersecret";
const NEW_PASSWORD = "even-more-secret";

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;

    const config = (token?: string, cookie?: string) => ({
      headers: {
        "x-publishable-api-key": publishableKey,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(cookie ? { cookie } : {}),
      },
      validateStatus: () => true,
    });
    const get = (path: string, token?: string, cookie?: string) =>
      api.get(path, config(token, cookie));
    const post = (path: string, body: unknown = {}, token?: string) =>
      api.post(path, body, config(token));

    const login = async (actor: string, email: string, password = PASSWORD) =>
      (await post(`/auth/${actor}/emailpass`, { email, password })).data.token as string;

    const createCustomer = async (email: string) => {
      const { data } = await post("/auth/customer/emailpass/register", { email, password: PASSWORD });
      await post("/store/customers", { email }, data.token);
      return login("customer", email);
    };

    const createAdmin = async (email: string) => {
      const container = getContainer();
      const user = await container.resolve(Modules.USER).createUsers({ email });
      const { data } = await post("/auth/user/emailpass/register", { email, password: PASSWORD });
      const { auth_identity_id } = JSON.parse(
        Buffer.from(data.token.split(".")[1], "base64url").toString()
      );
      await container
        .resolve(Modules.AUTH)
        .updateAuthIdentities({ id: auth_identity_id, app_metadata: { user_id: user.id } });
      return login("user", email);
    };

    const resetPassword = async (actor: string, email: string) => {
      const authService = getContainer().resolve(Modules.AUTH);
      const { jti } = await (authService as any).createPasswordResetToken({
        entity_id: email,
        provider: "emailpass",
      });
      const token = generateJwtToken(
        { entity_id: email, provider: "emailpass", actor_type: actor, purpose: "reset", jti },
        { secret: process.env.JWT_SECRET ?? "supersecret", expiresIn: "15m" }
      );
      const res = await post(`/auth/${actor}/emailpass/update`, { password: NEW_PASSWORD }, token);
      expect(res.status).toBe(200);
    };

    // Token times are whole seconds
    const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1100));

    beforeEach(async () => {
      const { result } = await createApiKeysWorkflow(getContainer()).run({
        input: { api_keys: [{ title: "Test", type: "publishable", created_by: "" }] },
      });
      publishableKey = result[0].token;
    });

    it("signs out other browsers after a password change and keeps this one", async () => {
      const email = "change@example.com";
      const other = await createCustomer(email);
      const current = await login("customer", email);
      await nextSecond();

      const changed = await post(
        "/store/customers/me/password",
        { current_password: PASSWORD, new_password: NEW_PASSWORD },
        current
      );
      expect(changed.status).toBe(200);

      expect((await get("/store/customers/me", other)).status).toBe(401);
      expect((await get("/store/customers/me", current)).status).toBe(401);
      expect((await post("/auth/token/refresh", {}, other)).status).toBe(401);
      expect((await get("/auth/mfa/factors", other)).status).toBe(401);

      const me = await get("/store/customers/me", changed.data.token);
      expect(me.status).toBe(200);
      expect(me.data.customer.email).toBe(email);
    });

    it("keeps public pages working with an old token", async () => {
      const email = "public@example.com";
      const token = await createCustomer(email);
      await nextSecond();
      await resetPassword("customer", email);

      expect((await get("/store/regions", token)).status).toBe(200);
      expect((await get("/store/orders", token)).status).toBe(401);
    });

    it("signs a customer out after a reset, without touching other customers", async () => {
      const email = "reset@example.com";
      const token = await createCustomer(email);
      const bystander = await createCustomer("bystander@example.com");
      await nextSecond();
      await resetPassword("customer", email);

      expect((await get("/store/customers/me", token)).status).toBe(401);
      expect((await get("/store/customers/me", bystander)).status).toBe(200);
      const fresh = await login("customer", email, NEW_PASSWORD);
      expect((await get("/store/customers/me", fresh)).status).toBe(200);
    });

    it("signs staff out of the admin after a reset", async () => {
      const email = "staff@example.com";
      const token = await createAdmin(email);
      const session = await post("/auth/session", {}, token);
      const cookie = session.headers["set-cookie"]![0].split(";")[0];
      expect((await get("/admin/users/me", token)).status).toBe(200);
      expect((await get("/admin/users/me", undefined, cookie)).status).toBe(200);
      await nextSecond();
      await resetPassword("user", email);

      expect((await get("/admin/users/me", token)).status).toBe(401);
      expect((await get("/admin/users/me", undefined, cookie)).status).toBe(401);
      const fresh = await login("user", email, NEW_PASSWORD);
      expect((await get("/admin/users/me", fresh)).status).toBe(200);
    });

    const loginFrom = async (ip: string, actor: string, email: string, password = "guess") => {
      const { headers, validateStatus } = config();
      const res = await api.post(
        `/auth/${actor}/emailpass`,
        { email, password },
        { headers: { ...headers, "x-forwarded-for": ip }, validateStatus }
      );
      return res.status;
    };

    it("lets the owner into the admin while someone else guesses the password", async () => {
      const email = "owner@example.com";
      await createAdmin(email);
      for (const actor of ["customer", "user"]) {
        for (let i = 0; i < 10; i++) {
          expect(await loginFrom("203.0.113.1", actor, email)).toBe(401);
        }
        // Stopped guesses don't count against the owner
        for (let i = 0; i < 110; i++) {
          expect(await loginFrom("203.0.113.1", actor, email)).toBe(429);
        }
      }
      expect(await loginFrom("203.0.113.1", "user", email, PASSWORD)).toBe(429);
      expect(await loginFrom("203.0.113.2", "user", email, PASSWORD)).toBe(200);
    });

    it("slows down guessing from many addresses", async () => {
      const email = "spread@example.com";
      for (let i = 0; i < 100; i++) {
        expect(await loginFrom(`198.51.100.${i}`, "user", email)).toBe(401);
      }
      expect(await loginFrom("198.51.100.200", "user", email)).toBe(429);
      expect(await loginFrom("198.51.100.200", "user", "other@example.com")).toBe(401);
    });

    const send = async (route: string, data: object) => {
      const [method, url] = route.split(" ");
      return (await api.request({ ...config(), method, url, data })).status;
    };

    // Medusa accepts all of these as the same login
    it.each([
      [
        "customer",
        [
          "GET /auth/customer/emailpass",
          "HEAD /auth/customer/emailpass",
          "POST /auth/%63ustomer/emailpass",
          "POST /auth/customer/%65mailpass",
          "POST /AUTH/customer/emailpass/",
          "POST /auth/customer/emailpass/register",
        ],
      ],
      [
        "user",
        [
          "GET /auth/user/emailpass",
          "HEAD /auth/user/emailpass",
          "POST /auth/%75ser/emailpass",
          "POST /auth/user/%65mailpass",
          "POST /AUTH/user/emailpass/",
          "POST /auth/user/emailpass/register",
          "POST /auth/other/emailpass",
          "POST /auth/Customer/emailpass",
        ],
      ],
    ])("counts every way to guess the password of a %s", async (actor, routes) => {
      const email = `ways-${actor}@example.com`;
      // Without a customer or user, registering again also tells whether the password is right
      await post(`/auth/${actor}/emailpass/register`, { email, password: PASSWORD });
      const guess = { email, password: "guess" };
      for (let i = 0; i < 10; i++) {
        const route = routes[i % routes.length];
        expect([route, await send(route, guess)]).toEqual([route, 401]);
      }
      for (const route of routes) {
        expect([route, await send(route, { email, password: PASSWORD })]).toEqual([route, 429]);
      }
    });

    it("has no other addresses that check a password", async () => {
      const email = "addresses@example.com";
      await createAdmin(email);
      for (const url of [
        "/auth//user/emailpass",
        "/auth/user//emailpass",
        "/auth/user/%2565mailpass",
        "/auth/user/EMAILPASS",
        "/auth/user/emailpass%20",
        "/auth/user/emailpass/callback",
        "/auth/emailpass/user",
      ]) {
        const status = await send(`POST ${url}`, { email, password: PASSWORD });
        expect([url, status >= 400 && status !== 429]).toEqual([url, true]);
      }
    });

    it("counts every way to ask for a reset link", async () => {
      for (const [actor, ...others] of [
        ["customer", "%63ustomer"],
        ["user", "%75ser", "other"],
      ]) {
        const body = { identifier: `reset-${actor}@example.com` };
        for (let i = 0; i < 5; i++) {
          expect(await send(`POST /auth/${actor}/emailpass/reset-password`, body)).toBe(201);
        }
        for (const url of [
          `/auth/${actor}/%65mailpass/reset-password`,
          ...others.map((other) => `/auth/${other}/emailpass/reset-password/`),
        ]) {
          expect([url, await send(`POST ${url}`, body)]).toEqual([url, 429]);
        }
      }
    });
  },
});
