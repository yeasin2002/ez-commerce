import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { unsubscribeWorkflow } from "../../../workflows/unsubscribe";
import { UnsubscribeSchema } from "./middlewares";

export async function POST(req: MedusaRequest<UnsubscribeSchema>, res: MedusaResponse) {
  const { result } = await unsubscribeWorkflow(req.scope).run({ input: req.validatedBody });
  res.json(result);
}
