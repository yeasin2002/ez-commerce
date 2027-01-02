import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { isEmailEnabled } from "../../../emails/send";
import { createStockAlertWorkflow } from "../../../workflows/create-stock-alert";
import { CreateStockAlertSchema } from "./middlewares";

export async function POST(req: MedusaStoreRequest<CreateStockAlertSchema>, res: MedusaResponse) {
  if (!isEmailEnabled()) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The store can't send emails yet");
  }
  const { website, ...input } = req.validatedBody;
  const [sales_channel_id] = req.publishable_key_context.sales_channel_ids;

  // A bot gets the same answer as a person, and so does someone who already asked
  if (!website) {
    await createStockAlertWorkflow(req.scope).run({ input: { ...input, sales_channel_id } });
  }
  return res.json({ success: true });
}
