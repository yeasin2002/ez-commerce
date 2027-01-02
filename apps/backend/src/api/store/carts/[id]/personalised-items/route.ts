import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { addPersonalisedItemWorkflow } from "../../../../../workflows/add-personalised-item";
import { AddPersonalisedItemSchema } from "../../middlewares";

export async function POST(req: MedusaRequest<AddPersonalisedItemSchema>, res: MedusaResponse) {
  await addPersonalisedItemWorkflow(req.scope).run({
    input: { ...req.validatedBody, cart_id: req.params.id },
  });

  return res.status(200).json({ cart_id: req.params.id });
}
