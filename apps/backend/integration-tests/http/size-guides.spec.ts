import { Modules } from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createSalesChannelsWorkflow,
  createUserAccountWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";

jest.setTimeout(240 * 1000);

const ROWS = [
  ["Size", "Chest"],
  ["M", "38 in"],
];

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let adminToken: string;
    let clothing: string;
    let shirts: string;
    let productId: string;
    let unsizedId: string;

    // 4xx responses are returned instead of thrown
    const config = (token?: string) => ({
      headers: {
        "x-publishable-api-key": publishableKey,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      validateStatus: () => true,
    });
    const post = (path: string, body: unknown, token?: string) =>
      api.post(path, body, config(token));
    const save = (size_guides: unknown[]) =>
      post("/admin/size-guides", { size_guides }, adminToken);
    const readGuide = async (id: string) =>
      (await api.get(`/store/size-guides?product_id=${id}`, config())).data.size_guide;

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

      const credentials = { email: "admin@example.com", password: "supersecret" };
      const { authIdentity } = await container
        .resolve(Modules.AUTH)
        .register("emailpass", { body: credentials });
      await createUserAccountWorkflow(container).run({
        input: { authIdentityId: authIdentity!.id, userData: { email: credentials.email } },
      });
      adminToken = (await post("/auth/user/emailpass", credentials)).data.token;

      const createCategory = async (name: string, parent_category_id?: string) => {
        const { result } = await createProductCategoriesWorkflow(container).run({
          input: { product_categories: [{ name, is_active: true, parent_category_id }] },
        });
        return result[0].id;
      };
      clothing = await createCategory("Clothing");
      shirts = await createCategory("Shirts", clothing);

      const { result: products } = await createProductsWorkflow(container).run({
        input: {
          products: [
            { title: "Shirt", options: [{ title: "Size", values: ["M"] }] },
            { title: "Cap", options: [{ title: "Colour", values: ["Red"] }] },
          ].map((product) => ({
            ...product,
            status: "published" as const,
            category_ids: [shirts],
          })),
        },
      });
      productId = products.find(({ title }) => title === "Shirt")!.id;
      unsizedId = products.find(({ title }) => title === "Cap")!.id;
    });

    it("shows a category's guide on its products with sizes, and the closest one first", async () => {
      expect(await readGuide(productId)).toBeNull();

      const response = await save([
        { title: "Clothing sizes", text: "", rows: ROWS, category_ids: [clothing] },
      ]);
      expect(response.status).toBe(200);
      const [guide] = response.data.size_guides;
      expect(guide.id).toEqual(expect.any(String));

      // Only what the shopper needs
      expect(await readGuide(productId)).toEqual({
        title: "Clothing sizes",
        text: "",
        rows: ROWS,
      });
      expect(await readGuide(unsizedId)).toBeNull();

      await save([guide, { title: "Shirt sizes", text: "", rows: ROWS, category_ids: [shirts] }]);
      expect((await readGuide(productId)).title).toBe("Shirt sizes");

      // The store content keeps working next to it
      const content = await api.get("/store/store-content", config());
      expect(content.data.store_content).not.toHaveProperty("size_guides");
    });

    it("lets staff choose a guide for one product", async () => {
      const { data } = await save([
        { title: "Clothing sizes", text: "", rows: ROWS, category_ids: [clothing] },
        { title: "Cap sizes", text: "Measure your head", rows: ROWS, category_ids: [] },
      ]);
      await post(
        `/admin/products/${unsizedId}`,
        { metadata: { size_guide_id: data.size_guides[1].id } },
        adminToken
      );
      expect((await readGuide(unsizedId)).title).toBe("Cap sizes");

      // A removed guide doesn't leave a broken link behind
      await save([data.size_guides[0]]);
      expect(await readGuide(unsizedId)).toBeNull();
    });

    it("refuses incomplete guides, unknown products and visitors", async () => {
      const guide = { title: "Sizes", text: "", rows: ROWS, category_ids: [] };
      expect((await save([{ ...guide, title: " " }])).status).toBe(400);
      expect((await save([{ ...guide, rows: [["Size"]] }])).status).toBe(400);
      expect((await save([{ ...guide, rows: [["Size", "Chest"], ["M"]] }])).status).toBe(400);
      expect((await post("/admin/size-guides", { size_guides: [] })).status).toBe(401);
      expect(await readGuide("prod_unknown")).toBeNull();
      expect((await api.get("/store/size-guides", config())).status).toBe(400);
    });
  },
});
