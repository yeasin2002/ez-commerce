import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createUserAccountWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import seed from "../../src/migration-scripts/initial-data-seed";

jest.setTimeout(240 * 1000);

const PRINTING = {
  enabled: true,
  title: "Name and number printing",
  prices: { bdt: 300, usd: 3 },
  name_max: 12,
  has_number: true,
};

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let adminToken: string;
    let bdt: string;
    let usd: string;
    let eur: string;
    let variant: { id: string; product_id: string };
    /** Today's price of the variant without printing */
    let price: { bdt: number; usd: number };

    // 4xx responses are returned instead of thrown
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

    const query = async (entity: string, fields: string[], filters = {}) =>
      (
        await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity, fields, filters })
      ).data as any[];

    const setPrinting = async (personalisation: object) => {
      const { status } = await post(
        `/admin/products/${variant.product_id}`,
        { metadata: { personalisation } },
        adminToken
      );
      expect(status).toBe(200);
    };
    const createCart = async (items: object[] = [], region_id = bdt) =>
      (await post("/store/carts", { region_id, items })).data.cart.id as string;
    const addPrinted = (cartId: string, text: object, quantity = 1) =>
      post(`/store/carts/${cartId}/personalised-items`, {
        variant_id: variant.id,
        quantity,
        ...text,
      });
    const readCart = async (cartId: string) =>
      (await get(`/store/carts/${cartId}?fields=*items,+items.metadata,+items.total,+total,*promotions`))
        .data.cart;
    const readItems = async (cartId: string) => (await readCart(cartId)).items as any[];

    const startSale = async (amount: number) => {
      const { data } = await post(
        "/admin/price-lists",
        {
          title: "Sale",
          description: "Sale",
          type: "sale",
          status: "active",
          prices: [{ amount, currency_code: "bdt", variant_id: variant.id }],
        },
        adminToken
      );
      return data.price_list.id as string;
    };

    const checkout = async (cartId: string) => {
      const address = {
        first_name: "Rahim",
        last_name: "Uddin",
        address_1: "House 1, Road 1",
        city: "Test City",
        province: "BD-13",
        country_code: "bd",
        phone: "+8801711000111",
      };
      await post(`/store/carts/${cartId}`, {
        email: "buyer@example.com",
        shipping_address: address,
        billing_address: address,
      });
      const { data: options } = await get(`/store/shipping-options?cart_id=${cartId}`);
      await post(`/store/carts/${cartId}/shipping-methods`, {
        option_id: options.shipping_options[0].id,
      });
      const { data } = await post("/store/payment-collections", { cart_id: cartId });
      await post(`/store/payment-collections/${data.payment_collection.id}/payment-sessions`, {
        provider_id: "pp_system_default",
      });
    };

    // The seed is slow, so the tests share one database. Each one makes its own cart.
    beforeAll(async () => {
      const container = getContainer();
      // `medusa db:migrate` creates this one through a core migration script
      await container
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" });
      await seed({ container });
      const [key] = await query("api_key", ["token"], { type: "publishable" });
      publishableKey = key.token;
      const regions = await query("region", ["id", "currency_code"]);
      const findRegion = (code: string) =>
        regions.find(({ currency_code }) => currency_code === code).id;
      bdt = findRegion("bdt");
      usd = findRegion("usd");
      eur = findRegion("eur");

      const { data } = await get(
        `/store/products?limit=1&region_id=${bdt}&fields=id,*variants.calculated_price`
      );
      const [product] = data.products;
      variant = { id: product.variants[0].id, product_id: product.id };
      const readPrice = async (region: string) => {
        const { data } = await get(
          `/store/products/${product.id}?region_id=${region}&fields=*variants.calculated_price`
        );
        return data.product.variants.find(({ id }: any) => id === variant.id).calculated_price
          .calculated_amount as number;
      };
      price = { bdt: await readPrice(bdt), usd: await readPrice(usd) };

      const credentials = { email: "admin@example.com", password: "supersecret" };
      const { authIdentity } = await container
        .resolve(Modules.AUTH)
        .register("emailpass", { body: credentials });
      await createUserAccountWorkflow(container).run({
        input: { authIdentityId: authIdentity!.id, userData: { email: credentials.email } },
      });
      adminToken = (await post("/auth/user/emailpass", credentials)).data.token;
    });

    it("adds printing with the staff's price, and keeps two names on two lines", async () => {
      const cartId = await createCart();
      // Off until staff switch it on
      expect((await addPrinted(cartId, { name: "Rahim", number: "10" })).status).toBe(400);
      await setPrinting({ ...PRINTING, enabled: false });
      expect((await addPrinted(cartId, { name: "Rahim", number: "10" })).status).toBe(400);

      await setPrinting(PRINTING);
      expect((await addPrinted(cartId, { name: " Rahim ", number: "07" })).status).toBe(200);
      let [item] = await readItems(cartId);
      expect(item.unit_price).toBe(price.bdt + 300);
      expect(item.metadata.personalisation).toEqual({
        title: PRINTING.title,
        name: "Rahim",
        number: "07",
        price: 300,
        currency_code: "bdt",
      });

      await addPrinted(cartId, { name: "Karim", number: "7" });
      await addPrinted(cartId, { name: "Rahim", number: "07" }, 2);
      await post(`/store/carts/${cartId}/line-items`, { variant_id: variant.id, quantity: 1 });
      const lines = (await readItems(cartId)).map(({ metadata, quantity, unit_price }) => [
        metadata?.personalisation?.name ?? null,
        quantity,
        unit_price - price.bdt,
      ]);
      expect(lines).toHaveLength(3);
      expect(lines).toEqual(
        expect.arrayContaining([
          ["Rahim", 3, 300],
          ["Karim", 1, 300],
          [null, 1, 0],
        ])
      );

      // Another name on the same quantity of stock still costs the same after a change
      [item] = (await readItems(cartId)).filter((line) => line.quantity === 3);
      await post(`/store/carts/${cartId}/line-items/${item.id}`, { quantity: 1 });
      [item] = (await readItems(cartId)).filter((line) => line.id === item.id);
      expect([item.quantity, item.unit_price]).toEqual([1, price.bdt + 300]);
    });

    it("checks the text on the server", async () => {
      await setPrinting(PRINTING);
      const cartId = await createCart();
      for (const text of [
        {},
        { name: "", number: "" },
        { name: "Thirteen char" },
        { name: "<b>x</b>" },
        { name: "Rahim\nUddin" },
        { name: "..." },
        { name: "Rahim", number: "100" },
        { name: "Rahim", number: "-1" },
        { name: "Rahim", number: "a" },
      ]) {
        expect([text, (await addPrinted(cartId, text)).status]).toEqual([text, 400]);
      }
      expect((await addPrinted(cartId, { name: "Rahim" }, 0)).status).toBe(400);
      expect((await addPrinted("cart_unknown", { name: "Rahim" })).status).toBe(404);
      expect(await readItems(cartId)).toHaveLength(0);

      expect((await addPrinted(cartId, { name: "সাকিব আল" })).status).toBe(200);
      expect((await addPrinted(cartId, { number: "9" })).status).toBe(200);

      await setPrinting({ ...PRINTING, has_number: false });
      expect((await addPrinted(cartId, { name: "Rahim", number: "9" })).status).toBe(400);
      expect((await addPrinted(cartId, { number: "9" })).status).toBe(400);
    });

    it("doesn't let the normal cart routes add, change or remove printing", async () => {
      await setPrinting(PRINTING);
      const forged = { personalisation: { name: "Free", number: "1", price: 0 } };
      const line = { variant_id: variant.id, quantity: 1, unit_price: 1, metadata: forged };

      expect((await post("/store/carts", { region_id: bdt, items: [line] })).status).toBe(400);
      const cartId = await createCart([{ variant_id: variant.id, quantity: 1 }]);
      expect((await post(`/store/carts/${cartId}/line-items`, line)).status).toBe(400);
      const [plain] = await readItems(cartId);
      const change = (id: string, metadata: unknown) =>
        post(`/store/carts/${cartId}/line-items/${id}`, { quantity: 1, metadata });
      expect((await change(plain.id, forged)).status).toBe(400);

      await addPrinted(cartId, { name: "Rahim", number: "10" });
      const printed = (await readItems(cartId)).find((item) => item.metadata?.personalisation);
      for (const metadata of [forged, {}, null, { personalisation: "" }, { note: "x" }]) {
        expect((await change(printed.id, metadata)).status).toBe(400);
      }
      const items = await readItems(cartId);
      expect(items).toHaveLength(2);
      expect(items.find(({ id }) => id === plain.id).metadata?.personalisation).toBeUndefined();
      expect(items.find(({ id }) => id === printed.id)).toMatchObject({
        unit_price: price.bdt + 300,
        metadata: printed.metadata,
      });
      // Other data on a normal line is none of our business
      expect((await change(plain.id, { note: "gift" })).status).toBe(200);
    });

    it("follows sales, price changes and the country like a normal line", async () => {
      await setPrinting(PRINTING);
      const sale = await startSale(1000);
      const cartId = await createCart();
      await addPrinted(cartId, { name: "Rahim", number: "10" });
      let [item] = await readItems(cartId);
      expect([item.unit_price, item.compare_at_unit_price]).toEqual([1300, price.bdt + 300]);

      await api.delete(`/admin/price-lists/${sale}`, config(adminToken));
      await setPrinting({ ...PRINTING, prices: { bdt: 350, usd: 3 } });
      await post(`/store/carts/${cartId}/line-items/${item.id}`, { quantity: 2 });
      [item] = await readItems(cartId);
      expect([item.unit_price, item.compare_at_unit_price]).toEqual([price.bdt + 350, null]);
      expect(item.metadata.personalisation.price).toBe(350);

      await post(`/store/carts/${cartId}`, { region_id: usd });
      [item] = await readItems(cartId);
      expect([item.quantity, item.unit_price]).toEqual([2, price.usd + 3]);
      expect(item.metadata.personalisation).toMatchObject({ name: "Rahim", currency_code: "usd" });

      // Staff set no price for euros
      expect((await addPrinted(await createCart([], eur), { name: "Rahim" })).status).toBe(400);
      await post(`/store/carts/${cartId}`, { region_id: bdt });
      [item] = await readItems(cartId);
      expect(item.unit_price).toBe(price.bdt + 350);
    });

    it("takes a promotion off the whole price of the line", async () => {
      await setPrinting(PRINTING);
      const { status } = await post(
        "/admin/promotions",
        {
          code: "TEN",
          type: "standard",
          status: "active",
          application_method: {
            type: "percentage",
            target_type: "items",
            allocation: "across",
            value: 10,
            currency_code: "bdt",
          },
        },
        adminToken
      );
      expect(status).toBe(200);
      const cartId = await createCart();
      await addPrinted(cartId, { name: "Rahim" });
      await post(`/store/carts/${cartId}`, { promo_codes: ["TEN"] });
      const cart = await readCart(cartId);
      expect(cart.promotions).toHaveLength(1);
      expect(cart.items[0].total).toBeCloseTo((price.bdt + 300) * 0.9);
    });

    it("carries the printing into the order, and refuses it when staff switched it off", async () => {
      await setPrinting(PRINTING);
      const cartId = await createCart();
      await addPrinted(cartId, { name: "Rahim", number: "10" });
      await checkout(cartId);

      await setPrinting({ ...PRINTING, enabled: false });
      const refused = await post(`/store/carts/${cartId}/complete`);
      expect(refused.status).toBe(400);
      expect(refused.data.message).toContain("no longer");
      // The price doesn't drop while it is off
      const [item] = await readItems(cartId);
      await post(`/store/carts/${cartId}/line-items/${item.id}`, { quantity: 2 });
      expect((await readItems(cartId))[0].unit_price).toBe(price.bdt + 300);

      await setPrinting(PRINTING);
      await checkout(cartId);
      const { data } = await post(`/store/carts/${cartId}/complete`);
      expect(data.type).toBe("order");
      const printed = {
        quantity: 2,
        unit_price: price.bdt + 300,
        metadata: { personalisation: expect.objectContaining({ name: "Rahim", number: "10" }) },
      };

      const admin = await get(`/admin/orders/${data.order.id}`, adminToken);
      expect(admin.data.order.items[0]).toMatchObject(printed);
      const confirmation = await get(
        `/store/orders/${data.order.id}?fields=*items,*items.metadata`
      );
      expect(confirmation.data.order.items[0]).toMatchObject(printed);
      const tracked = await post("/store/order-lookup", {
        order_number: String(data.order.display_id),
        contact: "buyer@example.com",
      });
      expect(tracked.data.order.items[0].personalisation).toMatchObject({
        name: "Rahim",
        number: "10",
      });

      // An order that exists is returned again, whatever staff changed since
      await setPrinting({ ...PRINTING, enabled: false });
      expect((await post(`/store/carts/${cartId}/complete`)).data.order?.id).toBe(data.order.id);
    });
  },
});
