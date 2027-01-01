import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { deleteReviewWorkflow } from "../../../../workflows/delete-review";
import { updateReviewWorkflow } from "../../../../workflows/update-review";
import { toOwnReview } from "../helpers";
import { UpdateReviewSchema } from "../middlewares";

export async function POST(
  req: AuthenticatedMedusaRequest<UpdateReviewSchema>,
  res: MedusaResponse
) {
  const { result } = await updateReviewWorkflow(req.scope).run({
    input: { ...req.validatedBody, id: req.params.id, customer_id: req.auth_context.actor_id },
  });

  return res.status(200).json({ review: toOwnReview(result) });
}

export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { id } = req.params;
  await deleteReviewWorkflow(req.scope).run({
    input: { id, customer_id: req.auth_context.actor_id },
  });

  return res.status(200).json({ id, object: "review", deleted: true });
}
