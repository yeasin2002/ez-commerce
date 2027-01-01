import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getReviewAccess } from "../../../../utils/review-access";
import { toOwnReview } from "../helpers";
import { OwnReviewSchema } from "../middlewares";

/** The customer's own review of a product, or whether they can write one. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { product_id } = req.validatedQuery as OwnReviewSchema;
  const { review, reason } = await getReviewAccess(req.scope, {
    product_id,
    customer_id: req.auth_context.actor_id,
  });

  return res.status(200).json({
    review: review && toOwnReview(review),
    can_review: !reason,
    reason,
  });
}
