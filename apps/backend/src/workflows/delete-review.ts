import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { REVIEW_MODULE } from "../modules/review";
import ReviewModuleService from "../modules/review/service";
import { findReview } from "./update-review";

/** `customer_id` limits it to that customer's own review. */
export type DeleteReviewInput = { id: string; customer_id?: string };

export const deleteReviewStep = createStep(
  "delete-review",
  async (input: DeleteReviewInput, { container }) => {
    const reviewService: ReviewModuleService = container.resolve(REVIEW_MODULE);
    const review = await findReview(reviewService, input);
    await reviewService.deleteReviews(review.id);
    return new StepResponse(review.id, review);
  },
  async (review, { container }) => {
    if (!review) return;
    const reviewService: ReviewModuleService = container.resolve(REVIEW_MODULE);
    await reviewService.createReviews(review);
  }
);

export const deleteReviewWorkflow = createWorkflow(
  "delete-review",
  function (input: DeleteReviewInput) {
    return new WorkflowResponse(deleteReviewStep(input));
  }
);
