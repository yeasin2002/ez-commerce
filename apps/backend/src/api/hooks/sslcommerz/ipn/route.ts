import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { confirmOnlinePaymentWorkflow } from "../../../../workflows/confirm-online-payment";
import { SslcommerzNotificationSchema } from "../../../hooks-sslcommerz/middlewares";

/** Anyone can call this. It only makes us ask the gateway about one of our own transactions. */
export async function POST(req: MedusaRequest<SslcommerzNotificationSchema>, res: MedusaResponse) {
  await confirmOnlinePaymentWorkflow(req.scope).run({ input: req.validatedBody });

  return res.status(200).json({ received: true });
}
