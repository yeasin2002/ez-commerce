import { Modules } from "@medusajs/framework/utils";
import { createApiKeysWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { connectGoogleCustomerWorkflow } from "../../src/workflows/connect-google-customer";
import { FakeGoogle } from "../fake-google";

jest.setTimeout(240 * 1000);

const PASSWORD = "supersecret";
const CALLBACK_URL = "https://shop.example.com/login/google";
const google = new FakeGoogle();

const medusaPath = require.resolve("@medusajs/medusa/package.json");
const providerPath = require.resolve("@medusajs/auth-google", { paths: [medusaPath] });
jest.doMock(require.resolve("jwks-rsa", { paths: [providerPath] }), () => google.keyClient);

const claims = (token: string) =>
  JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());

medusaIntegrationTestRunner({
  env: {
    GOOGLE_CLIENT_ID: google.clientId,
    GOOGLE_CLIENT_SECRET: google.clientSecret,
    GOOGLE_CALLBACK_URL: CALLBACK_URL,
  },
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;

    const config = (token?: string) => ({
      headers: {
        "x-publishable-api-key": publishableKey,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      validateStatus: () => true,
    });
    const get = (path: string, token?: string) => api.get(path, config(token));
    const post = (path: string, body: unknown = {}, token?: string) =>
      api.post(path, body, config(token));

    const profile = (email: string, sub = `google-${email}`) => ({
      sub,
      email,
      email_verified: true,
      given_name: "Nadia",
      family_name: "Islam",
    });

    const startLogin = async () => {
      const { data } = await post("/auth/customer/google");
      return { location: data.location as string, state: new URL(data.location).searchParams.get("state")! };
    };
    const callback = (code: string, state: string) =>
      get(`/auth/customer/google/callback?${new URLSearchParams({ code, state })}`);

    /** What the storefront does, from the button to the final token. */
    const signIn = async (person: ReturnType<typeof profile>) => {
      const { location, state } = await startLogin();
      const { data } = await callback(google.signIn(location, person), state);
      const connected = await post("/store/customers/google", {}, data.token);
      expect(connected.status).toBe(200);
      const refreshed = await post("/auth/token/refresh", {}, data.token);
      return {
        token: refreshed.data.token as string,
        passwordRemoved: connected.data.password_removed as boolean,
      };
    };

    const loginWithPassword = (email: string) =>
      post("/auth/customer/emailpass", { email, password: PASSWORD });

    const register = async (email: string) => {
      const { data } = await post("/auth/customer/emailpass/register", {
        email,
        password: PASSWORD,
      });
      const created = await post("/store/customers", { email }, data.token);
      return {
        id: created.data.customer.id as string,
        token: (await loginWithPassword(email)).data.token as string,
      };
    };

    const confirmEmail = async (email: string, token: string) => {
      const authService = getContainer().resolve(Modules.AUTH) as any;
      const verification = {
        auth_identity_id: claims(token).auth_identity_id,
        entity_id: email,
        entity_type: "email",
        code_provider: "test",
      };
      await authService.createAuthVerifications({
        ...verification,
        requested_at: new Date(),
        verified_at: new Date(),
      });
    };

    const me = (token: string) => get("/store/customers/me", token);
    const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1100));

    beforeAll(() => google.start());
    afterAll(() => google.stop());
    beforeEach(async () => {
      const { result } = await createApiKeysWorkflow(getContainer()).run({
        input: { api_keys: [{ title: "Test", type: "publishable", created_by: "" }] },
      });
      publishableKey = result[0].token;
    });

    it("sends the customer to Google with the configured callback", async () => {
      const { location } = await startLogin();
      const url = new URL(location);
      expect(url.origin).toBe("https://accounts.google.com");
      expect(url.searchParams.get("client_id")).toBe(google.clientId);
      expect(url.searchParams.get("redirect_uri")).toBe(CALLBACK_URL);
    });

    it("creates a customer once and signs in to the same one later", async () => {
      const first = await signIn(profile("new@example.com"));
      const { customer } = (await me(first.token)).data;
      expect(customer).toMatchObject({
        email: "new@example.com",
        first_name: "Nadia",
        last_name: "Islam",
      });
      expect(first.passwordRemoved).toBe(false);

      const second = await signIn(profile("new@example.com"));
      expect((await me(second.token)).data.customer.id).toBe(customer.id);
    });

    it("rejects an unknown state, a used code and an unverified email", async () => {
      const { location, state } = await startLogin();
      const code = google.signIn(location, profile("strict@example.com"));
      expect((await callback(code, "made-up")).status).toBe(401);
      expect((await callback(code, state)).status).toBe(200);
      expect((await callback(code, state)).status).toBe(401);

      const login = await startLogin();
      const unverified = google.signIn(login.location, {
        ...profile("unverified@example.com"),
        email_verified: false,
      });
      expect((await callback(unverified, login.state)).status).toBe(401);
    });

    it("connects a confirmed password account and keeps its password", async () => {
      const email = "confirmed@example.com";
      const account = await register(email);
      await confirmEmail(email, account.token);

      const { token, passwordRemoved } = await signIn(profile(email));
      expect(passwordRemoved).toBe(false);
      expect((await me(token)).data.customer.id).toBe(account.id);
      expect((await loginWithPassword(email)).status).toBe(200);

      // A password change ends the Google sessions of the account too
      await nextSecond();
      const changed = await post(
        "/store/customers/me/password",
        { current_password: PASSWORD, new_password: "even-more-secret" },
        token
      );
      expect(changed.status).toBe(200);
      expect((await me(token)).status).toBe(401);
      expect((await me(changed.data.token)).data.customer.id).toBe(account.id);
    });

    it("locks out a password that was set by someone who never confirmed the email", async () => {
      const email = "victim@example.com";
      const stranger = await register(email);
      await nextSecond();

      const { token, passwordRemoved } = await signIn(profile(email));
      expect(passwordRemoved).toBe(true);
      expect((await me(token)).data.customer.id).toBe(stranger.id);
      expect((await me(stranger.token)).status).toBe(401);
      expect((await loginWithPassword(email)).status).toBe(401);
    });

    it("puts everything back when connecting fails", async () => {
      const email = "rollback@example.com";
      const account = await register(email);
      const { location, state } = await startLogin();
      const { data } = await callback(google.signIn(location, profile(email)), state);
      const { auth_identity_id } = claims(data.token);

      const { transaction, errors } = await connectGoogleCustomerWorkflow(getContainer()).run({
        input: { auth_identity_id },
        throwOnError: false,
      });
      expect(errors).toHaveLength(0);
      expect((await loginWithPassword(email)).status).toBe(401);
      await connectGoogleCustomerWorkflow(getContainer()).cancel({ transaction });

      expect((await loginWithPassword(email)).status).toBe(200);
      expect((await me(account.token)).status).toBe(200);
      const identity = await getContainer()
        .resolve(Modules.AUTH)
        .retrieveAuthIdentity(auth_identity_id);
      expect(identity.app_metadata?.customer_id ?? null).toBeNull();
    });

    it("accepts only Google logins", async () => {
      expect((await post("/store/customers/google")).status).toBe(401);
      const { token } = await register("password-only@example.com");
      expect((await post("/store/customers/google", {}, token)).status).toBe(400);
    });
  },
});
