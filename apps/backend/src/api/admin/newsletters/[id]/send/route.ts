import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { isEmailEnabled } from "../../../../../emails/send";
import { startNewsletterWorkflow } from "../../../../../workflows/save-newsletter";

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!isEmailEnabled()) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Set up email (SMTP) first");
  }
  const { result } = await startNewsletterWorkflow(req.scope).run({
    input: { id: req.params.id },
  });
  res.json(result);
}
