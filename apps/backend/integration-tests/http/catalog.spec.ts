import { Modules } from "@medusajs/framework/utils";
import { createUserAccountWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import seed from "../../src/migration-scripts/initial-data-seed";

jest.setTimeout(240 * 1000);

// The storefront filters in the browser, so these are the store API answers it depends on
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let store: { headers: Record<string, string> };
    let admin: { headers: Record<string, string> };
    let salesChannelId: string;

    beforeAll(async () => {
      const container = getContainer();
      // `medusa db:migrate` creates this one through a core migration script
      await container
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" });
      await seed({ container });

      const [key] = await container.resolve(Modules.API_KEY).listApiKeys({ type: "publishable" });
      store = { headers: { "x-publishable-api-key": key.token } };
      const credentials = { email: "admin@example.com", password: "supersecret" };
      const { authIdentity } = await container
        .resolve(Modules.AUTH)
        .register("emailpass", { body: credentials });
      await createUserAccountWorkflow(container).run({
        input: { authIdentityId: authIdentity!.id, userData: { email: credentials.email } },
      });
      const login = await api.post("/auth/user/emailpass", credentials);
      admin = { headers: { authorization: `Bearer ${login.data.token}` } };
      const channels = await api.get(
        `/admin/api-keys/${key.id}?fields=sales_channels.id`,
        admin
      );
      salesChannelId = channels.data.api_key.sales_channels[0].id;
    });

    const createCategory = async (name: string, parent_category_id?: string) => {
      const body = { name, is_active: true, parent_category_id };
      const { data } = await api.post("/admin/product-categories", body, admin);
      return data.product_category.id as string;
    };

    const createProduct = async (title: string, body: Record<string, unknown>) => {
      const { data } = await api.post(
        "/admin/products",
        {
          title,
          status: "published",
          sales_channels: [{ id: salesChannelId }],
          options: [{ title: "Colour", values: ["Red"] }],
          variants: [
            { title: "Red", options: { Colour: "Red" }, prices: [{ amount: 100, currency_code: "bdt" }] },
          ],
          ...body,
        },
        admin
      );
      return data.product.id as string;
    };

    // One test, because the data is reset after each
    it("returns brand, colour and the sub-category tree, and pages through several categories", async () => {
      const type = await api.post("/admin/product-types", { value: "Acme" }, admin);
      const bags = await createCategory("Bags");
      const backpacks = await createCategory("Backpacks", bags);
      const school = await createCategory("School backpacks", backpacks);

      const inAll = await createProduct("In every category", {
        type_id: type.data.product_type.id,
        categories: [{ id: bags }, { id: backpacks }, { id: school }],
      });
      const inChild = await createProduct("In the lowest category", { categories: [{ id: school }] });

      const categories = await api.get(
        "/store/product-categories?fields=id,name,handle,parent_category_id&limit=1000",
        store
      );
      const parents = Object.fromEntries(
        categories.data.product_categories.map((c: any) => [c.id, c.parent_category_id])
      );
      expect(parents).toMatchObject({ [bags]: null, [backpacks]: bags, [school]: backpacks });

      const query = [bags, backpacks, school].map((id) => `category_id[]=${id}`).join("&");
      const fields = "id,type.value,variants.options.value,*variants.options.option";
      const pages = await Promise.all(
        [0, 1].map((offset) =>
          api.get(
            `/store/products?${query}&fields=${fields}&order=id&limit=1&offset=${offset}`,
            store
          )
        )
      );
      expect(pages.map(({ data }) => data.count)).toEqual([2, 2]);
      const products = pages.flatMap(({ data }) => data.products);
      expect(products.map((p) => p.id).sort()).toEqual([inAll, inChild].sort());

      const branded = products.find((p) => p.id === inAll);
      expect(branded.type.value).toBe("Acme");
      expect(branded.variants[0].options[0]).toMatchObject({
        value: "Red",
        option: { title: "Colour" },
      });
    });
  },
});
