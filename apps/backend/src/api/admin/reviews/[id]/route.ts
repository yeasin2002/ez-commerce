import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { deleteReviewWorkflow } from "../../../../workflows/delete-review";
import { moderateReviewWorkflow } from "../../../../workflows/update-review";
import { ModerateReviewSchema } from "../middlewares";

export async function POST(req: MedusaRequest<ModerateReviewSchema>, res: MedusaResponse) {
  const { result } = await moderateReviewWorkflow(req.scope).run({
    input: { ...req.validatedBody, id: req.params.id },
  });

  return res.status(200).json({ review: result });
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params;
  await deleteReviewWorkflow(req.scope).run({ input: { id } });

  return res.status(200).json({ id, object: "review", deleted: true });
}
