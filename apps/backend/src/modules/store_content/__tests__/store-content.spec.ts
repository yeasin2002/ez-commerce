import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { STORE_CONTENT_MODULE } from "..";
import StoreContent from "../models/store-content";
import StoreContentModuleService from "../service";

jest.setTimeout(60 * 1000);

moduleIntegrationTestRunner<StoreContentModuleService>({
  moduleName: STORE_CONTENT_MODULE,
  moduleModels: [StoreContent],
  resolve: "./src/modules/store_content",
  testSuite: ({ service }) => {
    it("keeps one document per key", async () => {
      const value = { hero: { title: "New season", links: ["/shop"] } };
      await service.createStoreContents({ key: "homepage", value });

      const [saved] = await service.listStoreContents({ key: "homepage" });
      expect(saved.value).toEqual(value);
      await expect(service.createStoreContents({ key: "homepage", value: {} })).rejects.toThrow(
        /already exists/
      );
    });
  },
});
