import { MedusaError, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { REVIEW_MODULE } from "../modules/review";
import ReviewModuleService from "../modules/review/service";
import { getReviewAccess, ReviewAccessInput } from "../utils/review-access";

export type ReviewContent = { rating: number; title?: string | null; content: string };
export type CreateReviewInput = ReviewContent & ReviewAccessInput;

const REFUSALS = {
  already_reviewed: "You have already reviewed this product",
  not_purchased: "Only customers who bought this product can review it",
  not_delivered: "You can review this product after it has been delivered",
};

const getReviewedOrderStep = createStep(
  "get-reviewed-order",
  async (input: ReviewAccessInput, { container }) => {
    const { order_id, reason } = await getReviewAccess(container, input);
    if (reason) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, REFUSALS[reason]);
    return new StepResponse(order_id);
  }
);

/** The public name: first name and last initial. */
export const getReviewerNameStep = createStep(
  "get-reviewer-name",
  async (customerId: string, { container }) => {
    const { first_name, last_name } = await container
      .resolve(Modules.CUSTOMER)
      .retrieveCustomer(customerId, { select: ["first_name", "last_name"] });
    const initial = [...(last_name?.trim() ?? "")][0];
    return new StepResponse(
      [first_name?.trim(), initial && `${initial.toUpperCase()}.`].filter(Boolean).join(" ") ||
        "Customer"
    );
  }
);

type NewReview = CreateReviewInput & { order_id: string; customer_name: string };

export const createReviewStep = createStep(
  "create-review",
  async (input: NewReview, { container }) => {
    const reviewService: ReviewModuleService = container.resolve(REVIEW_MODULE);
    const review = await reviewService.createReviews(input);
    return new StepResponse(review, review.id);
  },
  async (reviewId, { container }) => {
    if (!reviewId) return;
    const reviewService: ReviewModuleService = container.resolve(REVIEW_MODULE);
    await reviewService.deleteReviews(reviewId);
  }
);

export const createReviewWorkflow = createWorkflow(
  "create-review",
  function (input: CreateReviewInput) {
    const orderId = getReviewedOrderStep(input);
    const customerName = getReviewerNameStep(input.customer_id);
    const review = createReviewStep(
      transform({ input, orderId, customerName }, ({ input, orderId, customerName }) => ({
        ...input,
        order_id: orderId!,
        customer_name: customerName,
      }))
    );
    return new WorkflowResponse(review);
  }
);
