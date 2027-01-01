import {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { REVIEW_MODULE } from "../../../modules/review";
import ReviewModuleService from "../../../modules/review/service";
import { createReviewWorkflow } from "../../../workflows/create-review";
import { getAverage, toOwnReview } from "./helpers";
import { CreateReviewSchema, ListReviewsSchema } from "./middlewares";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { product_id, limit, offset } = req.validatedQuery as ListReviewsSchema;
  const reviewService: ReviewModuleService = req.scope.resolve(REVIEW_MODULE);

  const [reviews, ratings] = await Promise.all([
    reviewService.listReviews(
      { product_id, status: "approved" },
      { take: limit, skip: offset, order: { created_at: "DESC", id: "DESC" } }
    ),
    reviewService.countRatings(product_id),
  ]);

  return res.status(200).json({
    // Everyone can read this: no customer, order or review IDs
    reviews: reviews.map(({ rating, title, content, customer_name, created_at }) => ({
      rating,
      title,
      content,
      customer_name,
      created_at,
    })),
    ...getAverage(ratings),
    rating_counts: Object.fromEntries(
      [5, 4, 3, 2, 1].map((stars) => [
        stars,
        ratings.find(({ rating }) => rating === stars)?.count ?? 0,
      ])
    ),
    limit,
    offset,
  });
}

export async function POST(
  req: AuthenticatedMedusaRequest<CreateReviewSchema>,
  res: MedusaResponse
) {
  const { result } = await createReviewWorkflow(req.scope).run({
    input: { ...req.validatedBody, customer_id: req.auth_context.actor_id },
  });

  return res.status(200).json({ review: toOwnReview(result) });
}
