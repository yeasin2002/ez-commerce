import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  deleteNewsletterWorkflow,
  saveNewsletterWorkflow,
} from "../../../../workflows/save-newsletter";
import { SaveNewsletterSchema } from "../middlewares";

export async function POST(req: MedusaRequest<SaveNewsletterSchema>, res: MedusaResponse) {
  const { result } = await saveNewsletterWorkflow(req.scope).run({
    input: { ...req.validatedBody, id: req.params.id },
  });
  res.json({ newsletter: result });
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params;
  await deleteNewsletterWorkflow(req.scope).run({ input: { id } });
  res.json({ id, object: "newsletter", deleted: true });
}
