import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createContactMessageWorkflow } from "../../../workflows/create-contact-message";
import { CreateContactMessageSchema } from "./middlewares";

export async function POST(req: MedusaRequest<CreateContactMessageSchema>, res: MedusaResponse) {
  const { website, ...input } = req.validatedBody;

  // A bot gets the same answer as a person
  if (!website) await createContactMessageWorkflow(req.scope).run({ input });

  return res.status(200).json({ success: true });
}
