import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { NEWSLETTER_MODULE } from "..";
import Subscriber from "../models/subscriber";
import NewsletterModuleService from "../service";

jest.setTimeout(60 * 1000);

moduleIntegrationTestRunner<NewsletterModuleService>({
  moduleName: NEWSLETTER_MODULE,
  moduleModels: [Subscriber],
  resolve: "./src/modules/newsletter",
  testSuite: ({ service }) => {
    it("rejects a second subscriber with the same email", async () => {
      await service.createSubscribers({ email: "a@example.com" });

      await expect(
        service.createSubscribers({ email: "a@example.com" })
      ).rejects.toThrow(/already exists/);
    });
  },
});
