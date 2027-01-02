import { Modules } from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createProductsWorkflow,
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

    const get = (path: string) =>
      api.get(path, {
        headers: { "x-publishable-api-key": publishableKey },
        validateStatus: () => true,
      });

    const createProduct = async (
      title: string,
      metadata: Record<string, unknown>,
      { channelId = webId, status = "published" as "published" | "draft" } = {}
    ) => {
      const { result } = await createProductsWorkflow(getContainer()).run({
        input: {
          products: [
            {
              title,
              status,
              metadata,
              options: [{ title: "Type", values: ["Standard"] }],
              sales_channels: [{ id: channelId }],
            },
          ],
        },
      });
      return result[0].id;
    };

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
    });

    it("lists the products of this store that sold, most sold first", async () => {
      const few = await createProduct("Few", { sold_count: 9 });
      const many = await createProduct("Many", { sold_count: 10 });
      await createProduct("None", { sold_count: 0 });
      await createProduct("New", {});
      await createProduct("Typed by hand", { sold_count: "lots" });
      await createProduct("Hidden", { sold_count: 50 }, { status: "draft" });
      await createProduct("Elsewhere", { sold_count: 50 }, { channelId: otherId });
      const deleted = await createProduct("Deleted", { sold_count: 50 });
      await getContainer().resolve(Modules.PRODUCT).softDeleteProducts([deleted]);

      const all = await get("/store/best-sellers");
      expect(all.status).toBe(200);
      expect(all.data).toEqual({ product_ids: [many, few] });

      expect((await get("/store/best-sellers?limit=1")).data).toEqual({ product_ids: [many] });
      expect((await get("/store/best-sellers?limit=1000")).status).toBe(400);
    });
  },
});
