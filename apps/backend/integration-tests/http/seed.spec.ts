import { Modules, ProductStatus } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import seed from "../../src/migration-scripts/initial-data-seed";

jest.setTimeout(240 * 1000);

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    const seedStatuses = async (nodeEnv: string) => {
      // `medusa db:migrate` creates this one through a core migration script
      await getContainer()
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" });
      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = nodeEnv;
      try {
        await seed({ container: getContainer() });
      } finally {
        process.env.NODE_ENV = previous;
      }
      const products = await getContainer()
        .resolve(Modules.PRODUCT)
        .listProducts({}, { select: ["id", "status"], take: null });
      expect(products.length).toBeGreaterThan(0);
      return [...new Set(products.map(({ status }) => status))];
    };

    it("hides the sample products of a production store", async () => {
      expect(await seedStatuses("production")).toEqual([ProductStatus.DRAFT]);
    });

    it("shows the sample products during development", async () => {
      expect(await seedStatuses("development")).toEqual([ProductStatus.PUBLISHED]);
    });
  },
});
