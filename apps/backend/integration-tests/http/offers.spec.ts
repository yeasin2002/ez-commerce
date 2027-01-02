import { Modules } from "@medusajs/framework/utils";
import { CreatePromotionDTO } from "@medusajs/framework/types";
import {
  createApiKeysWorkflow,
  createProductsWorkflow,
  createPromotionsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";

jest.setTimeout(240 * 1000);

const DAY = 24 * 60 * 60 * 1000;

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let regionId: string;
    let bottleId: string;
    let jacketId: string;
    let giftCardId: string;
    let hiddenId: string;

    const list = (productIds: string[], region = regionId) =>
      api.get("/store/offers", {
        params: { product_id: productIds.join(","), region_id: region },
        headers: { "x-publishable-api-key": publishableKey },
        validateStatus: () => true,
      });
    const texts = async (...productIds: string[]) =>
      (await list(productIds)).data.offers.map(({ text }: { text: string }) => text).sort();

    let codeNumber = 0;
    const createPromotion = (
      method: Partial<CreatePromotionDTO["application_method"]> = {},
      promotion: Partial<CreatePromotionDTO> = {}
    ) =>
      createPromotionsWorkflow(getContainer()).run({
        input: {
          promotionsData: [
            {
              code: `SECRET${++codeNumber}`,
              type: "standard",
              status: "active",
              is_automatic: true,
              application_method: {
                type: "percentage",
                target_type: "items",
                allocation: "across",
                value: 10,
                ...method,
              },
              ...promotion,
            } as CreatePromotionDTO,
          ],
        },
      });
    const forProducts = (...values: string[]) => [
      { attribute: "items.product.id", operator: "in" as const, values },
    ];
    const campaign = (data: Record<string, unknown>) => ({
      campaign: { name: "Sale", campaign_identifier: `sale-${++codeNumber}`, ...data },
    });

    beforeEach(async () => {
      const container = getContainer();
      const {
        result: [channel],
      } = await createSalesChannelsWorkflow(container).run({
        input: { salesChannelsData: [{ name: "Web" }] },
      });
      const {
        result: [key],
      } = await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: "Web", type: "publishable", created_by: "" }] },
      });
      await linkSalesChannelsToApiKeyWorkflow(container).run({
        input: { id: key.id, add: [channel.id] },
      });
      publishableKey = key.token;
      const {
        result: [region],
      } = await createRegionsWorkflow(container).run({
        input: { regions: [{ name: "Bangladesh", currency_code: "bdt", countries: ["bd"] }] },
      });
      regionId = region.id;
      const product = (title: string, more = {}) => ({
        title,
        status: "published" as const,
        options: [{ title: "Type", values: ["Standard"] }],
        sales_channels: [{ id: channel.id }],
        ...more,
      });
      const { result: products } = await createProductsWorkflow(container).run({
        input: {
          products: [
            product("Bottle"),
            product("Jacket"),
            product("Gift card", { discountable: false }),
            product("Hidden", { status: "draft" as const }),
          ],
        },
      });
      const idOf = (title: string) => products.find((item) => item.title === title)!.id;
      bottleId = idOf("Bottle");
      jacketId = idOf("Jacket");
      giftCardId = idOf("Gift card");
      hiddenId = idOf("Hidden");
    });

    it("explains a buy-and-get offer only on its own products, without its code", async () => {
      await createPromotion(
        {
          value: 100,
          allocation: "each",
          max_quantity: 2,
          buy_rules_min_quantity: 3,
          apply_to_quantity: 1,
          buy_rules: forProducts(bottleId),
          target_rules: forProducts(bottleId),
        },
        { type: "buyget" }
      );

      const { status, data } = await list([bottleId]);
      expect(status).toBe(200);
      expect(data).toEqual({
        offers: [
          {
            text: "Buy 3, get 1 free. At most 2 free items per order.",
            ends_at: null,
            product_ids: [bottleId],
          },
        ],
      });
      expect(await texts(jacketId)).toEqual([]);
      expect(await texts(jacketId, bottleId)).toHaveLength(1);
      expect(await texts(hiddenId)).toEqual([]);
    });

    it("explains discounts on products, orders and delivery", async () => {
      await createPromotion();
      await createPromotion({ value: 15, line_item_min_quantity: 3 } as never);
      await createPromotion({ type: "fixed", value: 100, currency_code: "bdt", target_type: "order" });
      await createPromotion({ value: 100, target_type: "shipping_methods" });

      expect(await texts(bottleId)).toEqual([
        "10% off",
        "15% off when you buy 3 or more of the same option",
        "BDT\u00a0100.00 off your order",
        "Free delivery",
      ]);
      // Discounts skip this product, but its delivery is free as well
      expect(await texts(giftCardId)).toEqual(["Free delivery"]);
    });

    it("never shows codes, drafts, or offers that have ended, not started or run out", async () => {
      await createPromotion({}, { is_automatic: false });
      await createPromotion({}, { status: "draft" });
      const now = Date.now();
      await createPromotion({}, campaign({ ends_at: new Date(now - DAY) }));
      await createPromotion({}, campaign({ starts_at: new Date(now + DAY) }));
      await createPromotion({}, { code: "LIMITED", limit: 1 });
      await createPromotion({}, { code: "BUDGET", ...campaign({ budget: { type: "usage", limit: 1 } }) });
      // Nobody can promise this one: the rest of the budget may be too small for the discount
      await createPromotion({ value: 50, currency_code: "bdt" }, campaign({ budget: { type: "spend", limit: 1000, currency_code: "bdt" } }));
      const promotions = getContainer().resolve(Modules.PROMOTION);
      expect(await texts(bottleId)).toEqual(["10% off"]);
      await promotions.registerUsage(
        ["LIMITED", "BUDGET"].map((code) => ({ code, amount: 1 })) as never,
        { customer_id: null, customer_email: null }
      );
      expect(await texts(bottleId)).toEqual([]);

      const endsAt = new Date(now + DAY);
      await createPromotion({ value: 20 }, campaign({ ends_at: endsAt }));
      expect((await list([bottleId])).data.offers).toEqual([
        { text: "20% off", ends_at: endsAt.toISOString(), product_ids: [bottleId] },
      ]);
    });

    it("respects region and currency, and leaves out offers it can't explain", async () => {
      const rule = (attribute: string, operator: "in" | "ne", value: string) => ({
        rules: [{ attribute, operator, values: [value] }],
      });
      await createPromotion({ value: 11 }, rule("region.id", "in", "reg_other"));
      await createPromotion({ type: "fixed", value: 5, currency_code: "usd", target_type: "order" });
      await createPromotion({ value: 12 }, rule("customer.groups.id", "in", "cusgroup_vip"));
      await createPromotion({ value: 13 }, rule("customer.groups.id", "ne", "cusgroup_vip"));
      // The free product is another one than the product to buy
      await createPromotion(
        {
          value: 100,
          allocation: "each",
          max_quantity: 1,
          buy_rules_min_quantity: 2,
          apply_to_quantity: 1,
          buy_rules: forProducts(bottleId),
          target_rules: forProducts(jacketId),
        },
        { type: "buyget" }
      );
      expect(await texts(bottleId, jacketId)).toEqual([]);

      await createPromotion({ value: 14 }, rule("region.id", "in", regionId));
      await createPromotion({ value: 16 }, rule("shipping_address.country_code", "in", "bd"));
      expect(await texts(bottleId)).toEqual(["14% off", "16% off"]);
    });

    it("refuses bad requests", async () => {
      expect((await list([])).status).toBe(400);
      expect((await list([bottleId], "reg_unknown")).status).toBe(404);
    });
  },
});
