import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { CONTACT_MODULE } from "..";
import ContactMessage from "../models/contact-message";
import ContactModuleService from "../service";

jest.setTimeout(60 * 1000);

moduleIntegrationTestRunner<ContactModuleService>({
  moduleName: CONTACT_MODULE,
  moduleModels: [ContactMessage],
  resolve: "./src/modules/contact",
  testSuite: ({ service }) => {
    it("starts as new", async () => {
      const message = await service.createContactMessages({
        name: "Rahim",
        email: "rahim@example.com",
        message: "Where is my order?",
      });

      expect(message.status).toBe("new");
    });
  },
});
