import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { updateContactMessageWorkflow } from "../../../../workflows/update-contact-message";
import { UpdateContactMessageSchema } from "../middlewares";

export async function POST(req: MedusaRequest<UpdateContactMessageSchema>, res: MedusaResponse) {
  const { result } = await updateContactMessageWorkflow(req.scope).run({
    input: { id: req.params.id, status: req.validatedBody.status },
  });

  return res.status(200).json({ message: result });
}
