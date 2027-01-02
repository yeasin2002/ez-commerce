import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import sendCartReminders from "../../src/jobs/send-cart-reminders";
import seed from "../../src/migration-scripts/initial-data-seed";
import { FakeSmtp, ReceivedEmail } from "../fake-smtp";

jest.setTimeout(240 * 1000);

const SMTP_PORT = 25281;
const STOREFRONT = "https://shop.example.com";
const SHOPPER = "shopper@example.com";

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
  },
  testSuite: ({ api, getContainer, dbConnection }) => {
    let config: object;
    let regionId: string;
    let variantId: string;

    const post = (path: string, body: object = {}) => api.post(path, body, config);
    const reminders = (email = SHOPPER) =>
      smtp.to(email).filter(({ subject }) => subject === "You left something in your cart");
    const runJob = () => sendCartReminders(getContainer());

    const createCart = async ({ email = SHOPPER, quantity = 2 } = {}) => {
      const { data } = await post("/store/carts", { region_id: regionId });
      const address = {
        first_name: "Rahim",
        last_name: "Uddin",
        address_1: "House 1, Secret Road",
        city: "Dhaka",
        postal_code: "1205",
        province: "BD-13",
        country_code: "bd",
        phone: "+8801700000000",
      };
      if (quantity) {
        await post(`/store/carts/${data.cart.id}/line-items`, { variant_id: variantId, quantity });
      }
      await post(`/store/carts/${data.cart.id}`, {
        email,
        shipping_address: address,
        billing_address: address,
      });
      return data.cart.id as string;
    };

    /** Moves the last change of a cart into the past. */
    const leaveAlone = async (cartId: string, hours: number) => {
      const past = `now() - interval '${hours} hours'`;
      await dbConnection.raw(`update cart set updated_at = ${past} where id = ?`, [cartId]);
      await dbConnection.raw(`update cart_line_item set updated_at = ${past} where cart_id = ?`, [
        cartId,
      ]);
    };

    const order = async (cartId: string) => {
      const options = await api.get(`/store/shipping-options?cart_id=${cartId}`, config);
      await post(`/store/carts/${cartId}/shipping-methods`, {
        option_id: options.data.shipping_options[0].id,
      });
      const { data } = await post("/store/payment-collections", { cart_id: cartId });
      await post(`/store/payment-collections/${data.payment_collection.id}/payment-sessions`, {
        provider_id: "pp_system_default",
      });
      const completed = await post(`/store/carts/${cartId}/complete`);
      expect(completed.data.type).toBe("order");
    };

    const getToken = ({ text }: ReceivedEmail, path: string) =>
      text.match(new RegExp(`/${path}\\?token=([\\w-]+)`))![1];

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
      config = {
        headers: { "x-publishable-api-key": key.token },
        validateStatus: () => true,
      };
      const [region] = await container
        .resolve(Modules.REGION)
        .listRegions({ currency_code: "bdt" });
      regionId = region.id;
      const [variant] = await container.resolve(Modules.PRODUCT).listProductVariants({});
      variantId = variant.id;
    });
    beforeEach(() => {
      smtp.emails = [];
      delete process.env.CART_REMINDER_HOURS;
    });
    afterAll(() => smtp.stop());

    it("reminds once about a cart that was left alone", async () => {
      const cartId = await createCart();
      await runJob();
      expect(reminders()).toEqual([]);

      await leaveAlone(cartId, 5);
      await Promise.all([runJob(), runJob()]);
      await runJob();
      expect(reminders()).toHaveLength(1);
      expect(reminders()[0].text).toContain("Quantity: 2");
      expect(reminders()[0].text).toContain(`${STOREFRONT}/bd/restore-cart?token=`);
      expect(reminders()[0].text).not.toContain(cartId);
      expect(reminders()[0].text).not.toContain("Secret Road");
    });

    it("leaves empty, old and completed carts alone, and people who ordered since", async () => {
      await leaveAlone(await createCart({ quantity: 0 }), 5);
      await leaveAlone(await createCart({ email: "old@example.com" }), 24 * 10);

      const completed = await createCart({ email: "done@example.com" });
      await order(completed);
      await leaveAlone(completed, 5);

      await leaveAlone(await createCart({ email: "Since@example.com" }), 5);
      await order(await createCart({ email: "since@example.com" }));

      await runJob();
      for (const email of [SHOPPER, "old@example.com", "done@example.com", "since@example.com"]) {
        expect(reminders(email)).toEqual([]);
      }
    });

    it("sends one reminder to a person with two carts", async () => {
      await leaveAlone(await createCart(), 6);
      await leaveAlone(await createCart(), 5);
      await runJob();
      await runJob();
      expect(reminders()).toHaveLength(1);
    });

    it("checks the cart again before a later try", async () => {
      const cartId = await createCart();
      await leaveAlone(cartId, 5);
      smtp.rejected.set(SHOPPER, 0);
      await runJob();
      expect(smtp.rejected.get(SHOPPER)).toBe(1);
      smtp.rejected.clear();

      await order(cartId);
      await leaveAlone(cartId, 5);
      await dbConnection.raw(`update cart_reminder set updated_at = now() - interval '1 hour'`);
      await runJob();
      expect(reminders()).toEqual([]);
    });

    it("can be switched off or wait longer", async () => {
      await leaveAlone(await createCart(), 5);
      for (const hours of ["0", "6"]) {
        process.env.CART_REMINDER_HOURS = hours;
        await runJob();
      }
      expect(reminders()).toEqual([]);
    });

    it("gives the products back to who has the link, without personal details", async () => {
      const cartId = await createCart();
      await leaveAlone(cartId, 5);
      await runJob();
      const token = getToken(reminders()[0], "restore-cart");
      const restore = (value: string) => post("/store/cart-reminders/restore", { token: value });

      const restored = await restore(token);
      expect(restored.status).toBe(200);
      expect(restored.data.items).toEqual([
        expect.objectContaining({ variant_id: variantId, quantity: 2 }),
      ]);
      for (const secret of [cartId, SHOPPER, "Secret Road", "Rahim"]) {
        expect(JSON.stringify(restored.data)).not.toContain(secret);
      }

      const stopToken = getToken(reminders()[0], "unsubscribe");
      for (const wrong of [cartId, stopToken, `${token.slice(0, -2)}AA`]) {
        expect((await restore(wrong)).status).toBe(404);
      }
      await order(cartId);
      expect((await restore(token)).status).toBe(404);
    });

    it("stops reminders for an address with the link in the email", async () => {
      await leaveAlone(await createCart(), 5);
      await runJob();
      const token = getToken(reminders()[0], "unsubscribe");
      expect((await post("/store/unsubscribe", { token })).status).toBe(200);
      expect((await post("/store/unsubscribe", { token })).status).toBe(200);

      // Long enough ago that another reminder would be fine
      await dbConnection.raw(`update cart_reminder set created_at = now() - interval '30 days'`);
      smtp.emails = [];
      await leaveAlone(await createCart(), 5);
      await leaveAlone(await createCart({ email: "other@example.com" }), 5);
      await runJob();
      expect(reminders()).toEqual([]);
      expect(reminders("other@example.com")).toHaveLength(1);
    });
  },
});
