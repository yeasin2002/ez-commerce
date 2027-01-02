import {
  createApiKeysWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";

jest.setTimeout(240 * 1000);

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let webId: string;
    let otherId: string;
    let regionId: string;

    const suggest = (q: string, region = regionId) =>
      api.get("/store/search-suggestions", {
        params: { q, region_id: region },
        headers: { "x-publishable-api-key": publishableKey },
        validateStatus: () => true,
      });
    const titles = async (q: string) =>
      (await suggest(q)).data.products.map(({ title }: { title: string }) => title);

    const product = (
      title: string,
      { channelId = webId, status = "published" as "published" | "draft" } = {}
    ) => ({
      title,
      status,
      thumbnail: "https://example.com/photo.jpg",
      options: [{ title: "Type", values: ["Standard"] }],
      variants: [
        {
          title: "Standard",
          options: { Type: "Standard" },
          prices: [
            { amount: 1850, currency_code: "bdt" },
            { amount: 20, currency_code: "usd" },
          ],
        },
      ],
      sales_channels: [{ id: channelId }],
    });

    beforeEach(async () => {
      const container = getContainer();
      const { result: channels } = await createSalesChannelsWorkflow(container).run({
        input: { salesChannelsData: [{ name: "Web" }, { name: "Other" }] },
      });
      webId = channels.find(({ name }) => name === "Web")!.id;
      otherId = channels.find(({ name }) => name === "Other")!.id;
      const {
        result: [key],
      } = await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: "Web", type: "publishable", created_by: "" }] },
      });
      await linkSalesChannelsToApiKeyWorkflow(container).run({
        input: { id: key.id, add: [webId] },
      });
      publishableKey = key.token;
      const {
        result: [region],
      } = await createRegionsWorkflow(container).run({
        input: { regions: [{ name: "Bangladesh", currency_code: "bdt", countries: ["bd"] }] },
      });
      regionId = region.id;
      await createProductsWorkflow(container).run({
        input: {
          products: [
            product("Argentina Home Jersey"),
            product("Steel Water Bottle"),
            product("Waterproof Jacket"),
            product("পানির বোতল"),
            product("Argentina Secret Jersey", { status: "draft" }),
            product("Argentina Wholesale Jersey", { channelId: otherId }),
          ],
        },
      });
    });

    it("suggests products while typing, with photo and the region's price", async () => {
      const { status, data } = await suggest("argen");

      expect(status).toBe(200);
      expect(data.products).toEqual([
        {
          id: expect.any(String),
          title: "Argentina Home Jersey",
          handle: "argentina-home-jersey",
          thumbnail: "https://example.com/photo.jpg",
          variants: [
            expect.objectContaining({
              calculated_price: expect.objectContaining({
                calculated_amount: 1850,
                currency_code: "bdt",
              }),
            }),
          ],
        },
      ]);
    });

    it("finds words in any order, and puts the best match first", async () => {
      expect(await titles("bottle steel")).toEqual(["Steel Water Bottle"]);
      expect(await titles("water")).toEqual(["Steel Water Bottle", "Waterproof Jacket"]);
      expect(await titles("পানির")).toEqual(["পানির বোতল"]);
      expect(await titles("argentina bottle")).toEqual([]);
    });

    it("forgives small spelling mistakes, also in unfinished words", async () => {
      expect(await titles("argentna jersy")).toEqual(["Argentina Home Jersey"]);
      expect(await titles("botlte")).toEqual(["Steel Water Bottle"]);
      expect(await titles("arjenti")).toEqual(["Argentina Home Jersey"]);
      expect(await titles("zzzzzz")).toEqual([]);
    });

    it("treats special characters as text and refuses bad requests", async () => {
      expect(await titles("%%%")).toEqual([]);
      expect(await titles("' or 1=1 --")).toEqual([]);
      expect((await suggest("a")).status).toBe(400);
      expect((await suggest("a".repeat(101))).status).toBe(400);
      expect((await suggest("water", "reg_unknown")).status).toBe(404);
    });
  },
});
