import { ContainerRegistrationKeys, generateJwtToken, Modules } from "@medusajs/framework/utils";
import {
  beginReturnOrderWorkflow,
  cancelOrderWorkflow,
  confirmReturnRequestWorkflow,
  createUserAccountWorkflow,
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
  requestItemReturnWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { sendEventEmails } from "../../src/emails/send";
import retryEmails from "../../src/jobs/retry-emails";
import seed from "../../src/migration-scripts/initial-data-seed";
import emailSubscriber from "../../src/subscribers/emails";
import { FakeSmtp, ReceivedEmail } from "../fake-smtp";

jest.setTimeout(240 * 1000);

const SMTP_PORT = 25251;
const STOREFRONT = "https://shop.example.com";
const BACKEND = "https://api.example.com";
const STORE = "store@example.com";
const BUYER = "buyer@example.com";
const PASSWORD = "supersecret";

const smtp = new FakeSmtp();

medusaIntegrationTestRunner({
  env: {
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(SMTP_PORT),
    SMTP_SECURE: "false",
    SMTP_USER: "shop",
    SMTP_PASSWORD: "secret",
    EMAIL_FROM: "Test Shop <orders@example.com>",
    STOREFRONT_URL: STOREFRONT,
    BACKEND_PUBLIC_URL: BACKEND,
    STORE_NOTIFICATION_EMAIL: STORE,
  },
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let regionId: string;
    let variantId: string;

    const post = (path: string, body: unknown = {}, token?: string) =>
      api.post(path, body, {
        headers: {
          "x-publishable-api-key": publishableKey,
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        validateStatus: () => true,
      });

    const waitFor = async <T>(find: () => T | undefined | Promise<T | undefined>, what: string) => {
      const end = Date.now() + 30_000;
      while (Date.now() < end) {
        const found = await find();
        if (found) return found;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`Timed out waiting for ${what}`);
    };
    const waitForEmail = (to: string, subject: RegExp) =>
      waitFor(() => smtp.to(to).find((email) => subject.test(email.subject)), `${subject} to ${to}`);

    const listNotifications = (filters: object = {}) =>
      getContainer().resolve(Modules.NOTIFICATION).listNotifications(filters);

    const register = async (email: string) => {
      const registered = await post("/auth/customer/emailpass/register", {
        email,
        password: PASSWORD,
      });
      await post("/store/customers", { email }, registered.data.token);
      const { data } = await post("/auth/customer/emailpass", { email, password: PASSWORD });
      return data.token as string;
    };

    const placeOrder = async ({ email = BUYER, token }: { email?: string; token?: string } = {}) => {
      const { data } = await post("/store/carts", { region_id: regionId }, token);
      const cart = `/store/carts/${data.cart.id}`;
      const address = {
        first_name: '<img src="x">Rahim',
        last_name: "Uddin",
        address_1: "House 1, Road 1",
        city: "Dhaka",
        postal_code: "1205",
        province: "BD-13",
        country_code: "bd",
        phone: "+8801700000000",
      };
      await post(`${cart}/line-items`, { variant_id: variantId, quantity: 2 }, token);
      await post(cart, { email, shipping_address: address, billing_address: address }, token);
      const options = await api.get(`/store/shipping-options?cart_id=${data.cart.id}`, {
        headers: { "x-publishable-api-key": publishableKey },
      });
      await post(
        `${cart}/shipping-methods`,
        { option_id: options.data.shipping_options[0].id },
        token
      );
      const payment = await post("/store/payment-collections", { cart_id: data.cart.id }, token);
      await post(
        `/store/payment-collections/${payment.data.payment_collection.id}/payment-sessions`,
        { provider_id: "pp_system_default" },
        token
      );
      const completed = await post(`${cart}/complete`, {}, token);
      expect(completed.data.type).toBe("order");
      return completed.data.order;
    };

    const ship = async (order: { id: string; items: { id: string }[] }, no_notification = false) => {
      const container = getContainer();
      const items = order.items.map(({ id }) => ({ id, quantity: 2 }));
      const { result } = await createOrderFulfillmentWorkflow(container).run({
        input: { order_id: order.id, items },
      });
      await createOrderShipmentWorkflow(container).run({
        input: {
          order_id: order.id,
          fulfillment_id: result.id,
          items,
          no_notification,
          labels: [
            { tracking_number: "TRACK-1", tracking_url: "https://courier.example/TRACK-1", label_url: "#" },
            { tracking_number: "TRACK-2", tracking_url: "#", label_url: "#" },
          ],
        },
      });
      return result.id;
    };

    /** Both versions of an email must say it. */
    const expectBoth = (email: ReceivedEmail, ...values: string[]) => {
      for (const value of values) {
        expect(email.text).toContain(value);
        expect(email.html).toContain(value);
      }
    };

    const getResetToken = async (email: string) => {
      const { text } = await waitForEmail(email, /^Reset your password$/);
      return new URL(text.match(/https:\S+/)![0]).searchParams.get("token")!;
    };
    const setPassword = (token: string, password: string) =>
      post("/auth/customer/emailpass/update", { password }, token);

    beforeAll(async () => {
      await smtp.start(SMTP_PORT);
      const container = getContainer();
      await container
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" });
      await seed({ container });
      const [key] = await container
        .resolve(Modules.API_KEY)
        .listApiKeys({ type: "publishable" });
      publishableKey = key.token;
      const [region] = await container
        .resolve(Modules.REGION)
        .listRegions({ currency_code: "bdt" });
      regionId = region.id;
      const [variant] = await container.resolve(Modules.PRODUCT).listProductVariants({});
      variantId = variant.id;
    });
    beforeEach(() => {
      smtp.emails = [];
      smtp.rejected.clear();
    });
    afterAll(() => smtp.stop());

    it("confirms an order to the customer and tells the store", async () => {
      const order = await placeOrder();
      const [email, toStore] = await Promise.all([
        waitForEmail(BUYER, /^Order #\d+ confirmed$/),
        waitForEmail(STORE, /^New order #\d+$/),
      ]);
      const money = (amount: number) =>
        new Intl.NumberFormat("en-US", { style: "currency", currency: "BDT" }).format(amount);

      expect(email.headers).toMatch(/^From: "?Test Shop"? <orders@example.com>$/m);
      for (const received of [email, toStore]) {
        expectBoth(
          received,
          `#${order.display_id}`,
          order.items[0].product_title,
          "Quantity: 2",
          money(order.items[0].unit_price * 2),
          money(order.item_subtotal),
          money(order.shipping_subtotal),
          money(order.total),
          "House 1, Road 1",
          "Dhaka, 1205",
          "Cash on Delivery"
        );
        expect(received.html).not.toContain("<img");
        expect(received.html).toContain("&lt;img src=&quot;x&quot;&gt;Rahim Uddin");
      }
      expectBoth(email, `${STOREFRONT}/bd/order/${order.id}/confirmed`);
      expect(toStore.headers).toContain(`Reply-To: ${BUYER}`);
    });

    it("links an account order to the account and prefers the store's support email", async () => {
      await getContainer()
        .resolve("store_content")
        .createStoreContents({ key: "store_details", value: { support_email: "help@example.com" } });
      const token = await register("member@example.com");
      const order = await placeOrder({ email: "member@example.com", token });

      const email = await waitForEmail("member@example.com", /confirmed$/);
      await waitForEmail("help@example.com", /^New order/);
      expectBoth(email, `${STOREFRONT}/bd/account/orders/details/${order.id}`, "help@example.com");
      expect(email.headers).toContain("Reply-To: help@example.com");
      expect(smtp.to(STORE)).toEqual([]);
    });

    it("follows an order through shipping, delivery and a return", async () => {
      const container = getContainer();
      const order = await placeOrder();
      const fulfillmentId = await ship(order);
      const shipped = await waitForEmail(BUYER, /is on its way$/);
      expectBoth(
        shipped,
        `#${order.display_id}`,
        order.items[0].product_title,
        "TRACK-1",
        "https://courier.example/TRACK-1",
        "TRACK-2"
      );
      expect(shipped.html).not.toContain('href="#"');

      await markOrderFulfillmentAsDeliveredWorkflow(container).run({
        input: { orderId: order.id, fulfillmentId },
      });
      expectBoth(await waitForEmail(BUYER, /was delivered$/), order.items[0].product_title);

      const { result: change } = await beginReturnOrderWorkflow(container).run({
        input: { order_id: order.id },
      });
      const return_id = change.return_id!;
      await requestItemReturnWorkflow(container).run({
        input: {
          return_id,
          items: [{ id: order.items[0].id, quantity: 1, internal_note: "Too small" }],
        },
      });
      await confirmReturnRequestWorkflow(container).run({ input: { return_id } });

      const requested = await waitForEmail(BUYER, /^Return request for order/);
      expectBoth(requested, order.items[0].product_title, "Quantity: 1");
      expect(requested.text).not.toContain("Too small");
      const toStore = await waitForEmail(STORE, /^Return requested for order/);
      expectBoth(toStore, order.items[0].product_title, "Quantity: 1", "Too small", BUYER);
    });

    it("tells the customer about a cancelled order", async () => {
      const order = await placeOrder();
      await cancelOrderWorkflow(getContainer()).run({ input: { order_id: order.id } });
      const email = await waitForEmail(BUYER, /cancelled$/);
      expectBoth(email, `#${order.display_id}`, order.items[0].product_title);
    });

    it("stays quiet when staff switch the notification off", async () => {
      await ship(await placeOrder(), true);
      await waitForEmail(BUYER, /confirmed$/);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      expect(smtp.to(BUYER)).toHaveLength(1);
    });

    it("tells the store about a contact message", async () => {
      const container = getContainer();
      const message = await container.resolve("contact").createContactMessages({
        name: "<b>Nadia</b>",
        email: "nadia@example.com",
        message: "Where is my order?\nThanks",
      });
      await container
        .resolve(Modules.EVENT_BUS)
        .emit({ name: "contact.message_created", data: { id: message.id } });

      const email = await waitForEmail(STORE, /^New message from/);
      expect(email.headers).toContain("Reply-To: nadia@example.com");
      expect(email.text).toContain("Where is my order?\nThanks".replace("\n", "\r\n"));
      expect(email.html).toContain("Where is my order?<br>Thanks");
      expect(email.html).toContain("&lt;b&gt;Nadia&lt;/b&gt;");
    });

    it("sends one email when an event arrives more than once", async () => {
      const { id } = await placeOrder();
      await Promise.all([1, 2, 3].map(() => sendEventEmails(getContainer(), "order.placed", { id })));
      expect(smtp.to(BUYER)).toHaveLength(1);
      expect(smtp.to(STORE)).toHaveLength(1);
    });

    it("records a failed email and sends only that one again", async () => {
      smtp.rejected.set(BUYER, 0);
      const order = await placeOrder();
      await waitForEmail(STORE, /^New order/);
      // The first try and two quick retries
      await waitFor(() => smtp.rejected.get(BUYER) === 3 || undefined, "three attempts");
      const [failed] = await waitFor(async () => {
        const found = await listNotifications({ to: BUYER, status: "failure" });
        return found.length ? found : undefined;
      }, "the failure to be saved");
      expect(failed).toMatchObject({ template: "order-confirmed", resource_id: order.id });

      smtp.rejected.clear();
      await retryEmails(getContainer());
      await retryEmails(getContainer());

      expect(smtp.to(BUYER)).toHaveLength(1);
      expect(smtp.to(STORE)).toHaveLength(1);
      expect(await listNotifications({ status: "failure" })).toEqual([]);
    });

    it("sends an email again that a crash left unfinished, but never one with a secret", async () => {
      const service: any = getContainer().resolve(Modules.NOTIFICATION);
      const order = await placeOrder();
      await waitForEmail(BUYER, /confirmed$/);
      await waitForEmail(STORE, /^New order/);
      const [confirmed] = await waitFor(async () => {
        const found = await listNotifications({ to: BUYER, status: "success" });
        return found.length ? found : undefined;
      }, "the email to be saved");
      const [recent, secret] = await service.createNotifications([
        { to: "recent@example.com", channel: "email", template: "a", trigger_type: "order.placed", content: { subject: "Recent", text: "x", html: "x" } },
        { to: "secret@example.com", channel: "email", template: "b", trigger_type: "auth.password_reset", content: { subject: "Secret", text: "x", html: "x" } },
      ]);
      const ids = [confirmed.id, recent.id, secret.id];
      await service.updateNotifications(ids.map((id) => ({ id, status: "pending" })));
      await getContainer()
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw("update notification set created_at = now() - interval '11 minutes' where id in (?, ?)", [
          confirmed.id,
          secret.id,
        ]);
      smtp.emails = [];

      await retryEmails(getContainer());

      expect(smtp.emails).toHaveLength(1);
      expect(smtp.to(BUYER)[0].subject).toBe(`Order #${order.display_id} confirmed`);
      const saved = await listNotifications({ id: ids });
      const getStatus = (id: string) => saved.find((email) => email.id === id)!.status;
      expect(ids.map(getStatus)).toEqual(["success", "pending", "failure"]);
    });

    describe("password reset", () => {
      const email = "reset@example.com";
      const requestReset = (identifier = email, metadata = {}) =>
        post("/auth/customer/emailpass/reset-password", { identifier, metadata });

      it("emails a link that works once", async () => {
        await register(email);
        const log = jest.spyOn(console, "log");
        expect((await requestReset(email, { country_code: "bd" })).status).toBe(201);

        const received = await waitForEmail(email, /^Reset your password$/);
        const token = await getResetToken(email);
        expectBoth(received, `${STOREFRONT}/bd/forgot-password?token=${token}`, "15 minutes");

        // Neither the database nor the terminal has it
        const saved = await listNotifications();
        expect(saved).toHaveLength(1);
        expect(JSON.stringify(saved)).not.toContain(token);
        expect(log.mock.calls.flat().join()).not.toContain(token);
        log.mockRestore();

        expect((await setPassword(token, "new-password")).status).toBe(200);
        expect((await setPassword(token, "other-password")).status).toBe(401);
        const login = (password: string) =>
          post("/auth/customer/emailpass", { email, password });
        expect((await login("new-password")).status).toBe(200);
        expect((await login(PASSWORD)).status).toBe(401);
      });

      it("emails staff a link to the admin that works once", async () => {
        const admin = "admin@example.com";
        const container = getContainer();
        const { authIdentity } = await container
          .resolve(Modules.AUTH)
          .register("emailpass", { body: { email: admin, password: PASSWORD } } as any);
        await createUserAccountWorkflow(container).run({
          input: { authIdentityId: authIdentity!.id, userData: { email: admin } },
        });
        const reset = await post("/auth/user/emailpass/reset-password", { identifier: admin });
        expect(reset.status).toBe(201);

        const received = await waitForEmail(admin, /^Reset your password$/);
        const token = await getResetToken(admin);
        expectBoth(received, `${BACKEND}/app/reset-password?token=${token}`, "15 minutes");
        expect(JSON.stringify(await listNotifications())).not.toContain(token);

        const update = (password: string) =>
          post("/auth/user/emailpass/update", { password }, token);
        expect((await update("new-password")).status).toBe(200);
        expect((await update("other-password")).status).toBe(401);
        const login = await post("/auth/user/emailpass", { email: admin, password: "new-password" });
        expect(login.status).toBe(200);
      });

      it("refuses the token after 15 minutes", async () => {
        const address = "expired@example.com";
        await register(address);
        await requestReset(address);
        const token = await getResetToken(address);
        const { iat, exp, jti, ...claims } = JSON.parse(
          Buffer.from(token.split(".")[1], "base64url").toString()
        );
        expect(exp - iat).toBe(15 * 60);

        const { jwtSecret } = getContainer().resolve("configModule").projectConfig.http;
        const expired = generateJwtToken(claims, {
          secret: jwtSecret,
          expiresIn: "-1s",
          jwtOptions: { jwtid: jti },
        });
        expect((await setPassword(expired, "new-password")).status).toBe(401);
        expect((await setPassword(token, "new-password")).status).toBe(200);
      });

      it("ignores a country that isn't one", async () => {
        const address = "country@example.com";
        await register(address);
        await requestReset(address, { country_code: ".evil.example" });
        const { text } = await waitForEmail(address, /^Reset your password$/);
        expect(text).toContain(`${STOREFRONT}/forgot-password?token=`);
      });

      it("answers the same for an unknown address and sends nothing", async () => {
        expect((await requestReset("nobody@example.com")).status).toBe(201);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        expect(smtp.emails).toEqual([]);
      });

      it("stops after 5 requests for one address", async () => {
        for (let i = 0; i < 5; i++) {
          expect((await requestReset("flood@example.com")).status).toBe(201);
        }
        expect((await requestReset(" Flood@example.com")).status).toBe(429);
        expect((await requestReset("other@example.com")).status).toBe(201);
      });

      it("prints the link only in development without an email server", async () => {
        const log = jest.spyOn(console, "log").mockImplementation(() => {});
        const { NODE_ENV, SMTP_HOST } = process.env;
        const run = (token: string) =>
          emailSubscriber({
            event: {
              name: "auth.password_reset",
              data: { entity_id: email, actor_type: "customer", token },
            },
            container: getContainer(),
            pluginOptions: {},
          } as unknown as Parameters<typeof emailSubscriber>[0]);
        try {
          process.env.SMTP_HOST = "";
          await run("dev-token");
          expect(log.mock.calls.flat().join()).toContain("dev-token");
          log.mockClear();
          process.env.NODE_ENV = "production";
          await run("live-token");
          expect(log).not.toHaveBeenCalled();
        } finally {
          Object.assign(process.env, { NODE_ENV, SMTP_HOST });
          log.mockRestore();
        }
      });
    });

    it("emails a verification code that works", async () => {
      const email = "verify@example.com";
      const token = await register(email);
      const requested = await post(
        "/auth/verification/request",
        { entity_id: email, entity_type: "email" },
        token
      );
      expect(requested.status).toBeLessThan(300);

      const received = await waitForEmail(email, /^Your verification code$/);
      const code = received.html.match(/monospace[^>]*>([^<]+)</)![1];
      expect(received.text).toContain(code);
      expect(JSON.stringify(await listNotifications())).not.toContain(code);
      expect((await post("/auth/verification/confirm", { code })).status).toBeLessThan(300);
      expect((await post("/auth/verification/confirm", { code })).status).toBeGreaterThanOrEqual(400);
    });

    it("tells the storefront whether email is on", async () => {
      const { data } = await api.get("/store/email-status", {
        headers: { "x-publishable-api-key": publishableKey },
      });
      expect(data).toEqual({ enabled: true });
    });
  },
});
