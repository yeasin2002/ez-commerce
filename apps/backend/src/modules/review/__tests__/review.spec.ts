import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { REVIEW_MODULE } from "..";
import Review from "../models/review";
import ReviewModuleService from "../service";

jest.setTimeout(60 * 1000);

moduleIntegrationTestRunner<ReviewModuleService>({
  moduleName: REVIEW_MODULE,
  moduleModels: [Review],
  resolve: "./src/modules/review",
  testSuite: ({ service }) => {
    const review = {
      product_id: "prod_1",
      customer_id: "cus_1",
      order_id: "order_1",
      rating: 5,
      content: "Great shirt",
      customer_name: "Rahim",
    };

    it("starts as pending", async () => {
      expect((await service.createReviews(review)).status).toBe("pending");
    });

    it("allows one review per customer and product", async () => {
      await service.createReviews(review);

      await expect(service.createReviews({ ...review, order_id: "order_2" })).rejects.toThrow(
        /already exists/
      );
      await service.createReviews({ ...review, product_id: "prod_2" });
      await service.createReviews({ ...review, customer_id: "cus_2" });
    });

    it.each([0, 6])("rejects a rating of %i", async (rating) => {
      await expect(service.createReviews({ ...review, rating })).rejects.toThrow(
        /review_rating_check/
      );
    });
  },
});
