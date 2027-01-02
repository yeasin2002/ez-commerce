import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import sendStockAlerts from "../../src/jobs/send-stock-alerts";
import seed from "../../src/migration-scripts/initial-data-seed";
import { FakeSmtp } from "../fake-smtp";

jest.setTimeout(240 * 1000);

const SMTP_PORT = 25261;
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
    let publishableKey: string;
    let soldOut: { id: string; product: { title: string; handle: string } };
    let inStockId: string;

    const ask = (body: object) =>
      api.post(
        "/store/stock-alerts",
        { variant_id: soldOut.id, email: SHOPPER, country_code: "bd", ...body },
        { headers: { "x-publishable-api-key": publishableKey }, validateStatus: () => true }
      );

    const setStock = async (variantId: string, stocked_quantity: number) => {
      const container = getContainer();
      const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "product_variant",
        fields: ["inventory_items.inventory_item_id"],
        filters: { id: variantId },
      });
      const inventory = container.resolve(Modules.INVENTORY);
      const levels = await inventory.listInventoryLevels({
        inventory_item_id: data[0].inventory_items!.map((item) => item!.inventory_item_id),
      });
      await inventory.updateInventoryLevels(
        levels.map(({ inventory_item_id, location_id }) => ({
          inventory_item_id,
          location_id,
          stocked_quantity,
        }))
      );
    };

    /** The job waits before it tries a failed email again. */
    const skipTheWait = () =>
      dbConnection.raw(`update stock_alert set updated_at = now() - interval '1 hour'`);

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
      const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "product_variant",
        fields: ["id", "product.title", "product.handle"],
        pagination: { take: 2 },
      });
      soldOut = data[0] as typeof soldOut;
      inStockId = data[1].id;
      await setStock(soldOut.id, 0);
    });
    beforeEach(() => {
      smtp.emails = [];
      smtp.rejected.clear();
      smtp.isSilent = false;
    });
    afterAll(() => smtp.stop());

    it("sends one email when the option is back, and none before", async () => {
      expect((await ask({})).data).toEqual({ success: true });
      await sendStockAlerts(getContainer());
      expect(smtp.emails).toEqual([]);

      await setStock(soldOut.id, 3);
      await Promise.all([sendStockAlerts(getContainer()), sendStockAlerts(getContainer())]);
      await sendStockAlerts(getContainer());

      const emails = smtp.to(SHOPPER);
      expect(emails).toHaveLength(1);
      expect(emails[0].subject).toContain("back in stock");
      expect(emails[0].text).toContain(soldOut.product.title);
      expect(emails[0].text).toContain(`${STOREFRONT}/bd/shop/${soldOut.product.handle}`);
    });

    it("keeps one request when someone asks twice, with the same answer", async () => {
      const answers = await Promise.all([
        ask({}),
        ask({ email: " Shopper@Example.com " }),
        ask({}),
      ]);
      for (const { status, data } of answers) {
        expect(status).toBe(200);
        expect(data).toEqual({ success: true });
      }
      await setStock(soldOut.id, 3);
      await sendStockAlerts(getContainer());
      expect(smtp.to(SHOPPER)).toHaveLength(1);
    });

    it("can be asked again when the option sells out again", async () => {
      await ask({});
      await setStock(soldOut.id, 3);
      await sendStockAlerts(getContainer());
      await setStock(soldOut.id, 0);
      await ask({});
      await sendStockAlerts(getContainer());
      expect(smtp.to(SHOPPER)).toHaveLength(1);
      await setStock(soldOut.id, 3);
      await sendStockAlerts(getContainer());
      expect(smtp.to(SHOPPER)).toHaveLength(2);
    });

    it("refuses an option that can be bought, doesn't exist or isn't for sale", async () => {
      expect((await ask({ variant_id: inStockId })).status).toBe(400);
      expect((await ask({ variant_id: "variant_missing" })).status).toBe(404);
      const products = getContainer().resolve(Modules.PRODUCT);
      const variant = await products.retrieveProductVariant(soldOut.id);
      await products.updateProducts(variant.product_id!, { status: "draft" });
      expect((await ask({})).status).toBe(404);
    });

    it("sends a failed email again, but never more than once", async () => {
      await ask({});
      await setStock(soldOut.id, 3);
      smtp.rejected.set(SHOPPER, 0);
      await sendStockAlerts(getContainer());
      await sendStockAlerts(getContainer());
      expect(smtp.rejected.get(SHOPPER)).toBe(1);

      smtp.rejected.clear();
      await skipTheWait();
      await sendStockAlerts(getContainer());
      await skipTheWait();
      await sendStockAlerts(getContainer());
      expect(smtp.to(SHOPPER)).toHaveLength(1);
    });

    it("doesn't send again when the mail server took the email but never confirmed it", async () => {
      const email = "silent@example.com";
      expect((await ask({ email })).status).toBe(200);
      await setStock(soldOut.id, 3);
      smtp.isSilent = true;
      await sendStockAlerts(getContainer());
      expect(smtp.to(email)).toHaveLength(1);

      smtp.isSilent = false;
      await skipTheWait();
      await sendStockAlerts(getContainer());
      expect(smtp.to(email)).toHaveLength(1);
    });

    it("doesn't send again when the server stopped in the middle of sending", async () => {
      expect((await ask({ email: "stopped@example.com" })).status).toBe(200);
      await setStock(soldOut.id, 3);
      await dbConnection.raw(`update stock_alert set status = 'sending'`);
      await skipTheWait();
      await sendStockAlerts(getContainer());
      await skipTheWait();
      await sendStockAlerts(getContainer());
      expect(smtp.emails).toEqual([]);
    });

    it("ignores bots and limits how often an address can be entered", async () => {
      const bot = await ask({ email: "bot@example.com", website: "https://spam.example" });
      expect(bot.data).toEqual({ success: true });
      await setStock(soldOut.id, 3);
      await sendStockAlerts(getContainer());
      expect(smtp.emails).toEqual([]);

      await setStock(soldOut.id, 0);
      const statuses: number[] = [];
      for (let i = 0; i < 11; i++) statuses.push((await ask({ email: "many@example.com" })).status);
      expect(statuses.slice(0, 10)).toEqual(Array(10).fill(200));
      expect(statuses[10]).toBe(429);
    });
  },
});
