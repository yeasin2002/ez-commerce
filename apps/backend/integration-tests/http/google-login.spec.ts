import { Modules } from "@medusajs/framework/utils";
import { createApiKeysWorkflow, removeCustomerAccountWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { connectGoogleCustomerWorkflow } from "../../src/workflows/connect-google-customer";
import { removeCustomerLoginsWorkflow } from "../../src/workflows/remove-customer-logins";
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

    const addDetails = async (token: string) => {
      await post("/store/customers/me", { first_name: "Stranger", phone: "+8801700000000" }, token);
      const { status } = await post(
        "/store/customers/me/addresses",
        { first_name: "Stranger", address_1: "1 Road", city: "Dhaka", country_code: "bd" },
        token
      );
      expect(status).toBe(200);
    };
    const customerLogins = (customer_id: string) =>
      getContainer().resolve(Modules.AUTH).listAuthIdentities({ app_metadata: { customer_id } });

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
      await addDetails(account.token);
      await confirmEmail(email, account.token);

      const { token, passwordRemoved } = await signIn(profile(email));
      expect(passwordRemoved).toBe(false);
      const { customer } = (await me(token)).data;
      expect(customer).toMatchObject({ id: account.id, first_name: "Stranger" });
      expect(customer.addresses).toHaveLength(1);
      expect((await loginWithPassword(email)).status).toBe(200);

      const session = await post("/auth/session", {}, token);
      const cookie = session.headers["set-cookie"]![0].split(";")[0];
      const { headers, validateStatus } = config();
      const withCookie = { headers: { ...headers, cookie }, validateStatus };
      expect((await api.get("/store/customers/me", withCookie)).status).toBe(200);

      // A password change ends the Google sessions of the account too
      await nextSecond();
      const changed = await post(
        "/store/customers/me/password",
        { current_password: PASSWORD, new_password: "even-more-secret" },
        token
      );
      expect(changed.status).toBe(200);
      expect((await me(token)).status).toBe(401);
      expect((await api.post("/auth/token/refresh", {}, withCookie)).status).toBe(401);
      expect((await api.get("/store/customers/me", withCookie)).status).toBe(401);
      expect((await me(changed.data.token)).data.customer.id).toBe(account.id);
    });

    it("locks out a password that was set by someone who never confirmed the email", async () => {
      const email = "victim@example.com";
      const stranger = await register(email);
      await addDetails(stranger.token);
      const orderService = getContainer().resolve(Modules.ORDER);
      await orderService.createOrders({ currency_code: "bdt", customer_id: stranger.id, email });
      await nextSecond();

      const { token, passwordRemoved } = await signIn(profile(email));
      expect(passwordRemoved).toBe(true);
      expect((await me(token)).data.customer).toMatchObject({
        id: stranger.id,
        first_name: "Nadia",
        last_name: "Islam",
        phone: null,
        addresses: [],
      });
      expect(await orderService.listOrders({ customer_id: stranger.id })).toHaveLength(1);
      expect((await me(stranger.token)).status).toBe(401);
      expect((await loginWithPassword(email)).status).toBe(401);
    });

    it("leaves the admin login of staff alone when they use Google at the shop", async () => {
      const email = "staff-shopper@example.com";
      const account = await register(email);
      await addDetails(account.token);
      await getContainer().resolve(Modules.AUTH).updateAuthIdentities({
        id: claims(account.token).auth_identity_id,
        app_metadata: { user_id: "user_1" },
      });

      const { token, passwordRemoved } = await signIn(profile(email));
      expect(passwordRemoved).toBe(false);
      const { customer } = (await me(token)).data;
      expect(customer).toMatchObject({ id: account.id, first_name: "Stranger" });
      expect(customer.addresses).toHaveLength(1);
      expect((await post("/auth/user/emailpass", { email, password: PASSWORD })).status).toBe(200);
    });

    it("never makes someone with a Google account staff", async () => {
      const email = "intruder@example.com";
      const { location, state } = await startLogin();
      const code = google.signIn(location, profile(email));
      const query = new URLSearchParams({ code, state });
      const asStaff = await get(`/auth/user/google/callback?${query}`);
      const { token } = asStaff.data;
      const created = await post("/auth/google/user", {}, token);
      const users = await getContainer().resolve(Modules.USER).listUsers({ email });
      expect({ login: asStaff.status, created: created.status, users: users.length }).toEqual({
        login: 400,
        created: 400,
        users: 0,
      });
      expect((await post("/auth/user/google")).status).toBe(400);
    });

    it("doesn't count Google logins as password attempts", async () => {
      const email = "both@example.com";
      await register(email);
      for (let i = 0; i < 12; i++) {
        expect((await post("/auth/customer/google", { email })).status).toBe(200);
      }
      expect((await loginWithPassword(email)).status).toBe(200);
    });

    it("puts everything back when connecting fails", async () => {
      const email = "rollback@example.com";
      const account = await register(email);
      await addDetails(account.token);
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
      const { customer } = (await me(account.token)).data;
      expect(customer).toMatchObject({ first_name: "Stranger", phone: "+8801700000000" });
      expect(customer.addresses).toHaveLength(1);
      const identity = await getContainer()
        .resolve(Modules.AUTH)
        .retrieveAuthIdentity(auth_identity_id);
      expect(identity.app_metadata?.customer_id ?? null).toBeNull();
    });

    it("removes every login of a deleted customer, so the owner can start again", async () => {
      const email = "deleted@example.com";
      const account = await register(email);
      await confirmEmail(email, account.token);
      await signIn(profile(email));
      expect(await customerLogins(account.id)).toHaveLength(2);

      await removeCustomerAccountWorkflow(getContainer()).run({ input: { customerId: account.id } });
      const allLogins = () => getContainer().resolve(Modules.AUTH).listAuthIdentities();
      for (let i = 0; i < 50 && (await allLogins()).length; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      expect(await allLogins()).toHaveLength(0);

      const fresh = await register(email);
      expect(fresh.id).not.toBe(account.id);
      const { token } = await signIn(profile(email));
      expect((await me(token)).data.customer.id).toBe(fresh.id);
    });

    it("keeps the admin login of staff whose customer account is deleted", async () => {
      const { id, token } = await register("staff@example.com");
      const authService = getContainer().resolve(Modules.AUTH);
      const { auth_identity_id } = claims(token);
      await authService.updateAuthIdentities({
        id: auth_identity_id,
        app_metadata: { user_id: "user_1" },
      });
      await getContainer().resolve(Modules.CUSTOMER).deleteCustomers([id]);
      await removeCustomerLoginsWorkflow(getContainer()).run({ input: { customer_id: id } });
      const login = await authService.retrieveAuthIdentity(auth_identity_id);
      expect(login.app_metadata).toMatchObject({ customer_id: null, user_id: "user_1" });
    });

    it("gives a Google login a new customer when its old one is gone", async () => {
      const email = "gone@example.com";
      const first = await signIn(profile(email));
      const { id } = (await me(first.token)).data.customer;
      await getContainer().resolve(Modules.CUSTOMER).deleteCustomers([id]);

      const second = await signIn(profile(email));
      const { customer } = (await me(second.token)).data;
      expect(customer.email).toBe(email);
      expect(customer.id).not.toBe(id);
    });

    it("accepts only Google logins", async () => {
      expect((await post("/store/customers/google")).status).toBe(401);
      const { token } = await register("password-only@example.com");
      expect((await post("/store/customers/google", {}, token)).status).toBe(400);
    });
  },
});
