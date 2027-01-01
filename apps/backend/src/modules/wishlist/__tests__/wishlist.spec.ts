import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { WISHLIST_MODULE } from "..";
import WishlistItem from "../models/wishlist-item";
import WishlistModuleService from "../service";

jest.setTimeout(60 * 1000);

moduleIntegrationTestRunner<WishlistModuleService>({
  moduleName: WISHLIST_MODULE,
  moduleModels: [WishlistItem],
  resolve: "./src/modules/wishlist",
  testSuite: ({ service }) => {
    it("saves a product once per customer", async () => {
      const item = { customer_id: "cus_1", product_id: "prod_1" };
      await service.createWishlistItems(item);

      await expect(service.createWishlistItems(item)).rejects.toThrow(/already exists/);
      await service.createWishlistItems({ ...item, customer_id: "cus_2" });
    });
  },
});
