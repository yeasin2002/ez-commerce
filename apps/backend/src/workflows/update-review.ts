import { MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { REVIEW_MODULE } from "../modules/review";
import ReviewModuleService, { ReviewDTO } from "../modules/review/service";
import { getReviewerNameStep, ReviewContent } from "./create-review";

type ReviewFilter = { id: string; customer_id?: string };

/** Someone else's review looks the same as one that doesn't exist. */
export const findReview = async (service: ReviewModuleService, filter: ReviewFilter) => {
  const [review] = await service.listReviews(filter);
  if (!review) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Review with id: ${filter.id} was not found`);
  }
  return review;
};

type UpdateReviewStepInput = {
  filter: ReviewFilter;
  data: Partial<ReviewDTO>;
  /** Refuses the update if the review has changed since this time. */
  unchanged_since?: string;
};

export const updateReviewStep = createStep(
  "update-review",
  async ({ filter, data, unchanged_since }: UpdateReviewStepInput, { container }) => {
    const reviewService: ReviewModuleService = container.resolve(REVIEW_MODULE);
    const previous = await findReview(reviewService, filter);
    if (unchanged_since && +new Date(unchanged_since) !== +new Date(previous.updated_at)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "This review has changed since you opened it. Please read it again."
      );
    }
    const review = await reviewService.updateReviews({ id: previous.id, ...data });
    const { id, rating, title, content, customer_name, status } = previous;
    return new StepResponse(review, { id, rating, title, content, customer_name, status });
  },
  async (previous, { container }) => {
    if (!previous) return;
    const reviewService: ReviewModuleService = container.resolve(REVIEW_MODULE);
    await reviewService.updateReviews(previous);
  }
);

export type UpdateReviewInput = ReviewContent & { id: string; customer_id: string };

/** A customer's edit. It has to be approved again. */
export const updateReviewWorkflow = createWorkflow(
  "update-review",
  function (input: UpdateReviewInput) {
    const customerName = getReviewerNameStep(input.customer_id);
    const review = updateReviewStep(
      transform({ input, customerName }, ({ input, customerName }) => ({
        filter: { id: input.id, customer_id: input.customer_id },
        data: {
          rating: input.rating,
          title: input.title ?? null,
          content: input.content,
          customer_name: customerName,
          status: "pending" as const,
        },
      }))
    );
    return new WorkflowResponse(review);
  }
);

export type ModerateReviewInput = {
  id: string;
  status: "approved" | "rejected";
  updated_at: string;
};

export const moderateReviewWorkflow = createWorkflow(
  "moderate-review",
  function (input: ModerateReviewInput) {
    const review = updateReviewStep({
      filter: { id: input.id },
      data: { status: input.status },
      unchanged_since: input.updated_at,
    });
    return new WorkflowResponse(review);
  }
);
