import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createSubscriberWorkflow } from "../../../workflows/create-subscriber";
import { CreateSubscriberSchema } from "./middlewares";

export async function POST(
  req: MedusaRequest<CreateSubscriberSchema>,
  res: MedusaResponse
) {
  const { email } = req.validatedBody;

  await createSubscriberWorkflow(req.scope).run({
    input: { email },
  });

  // The same answer for everyone, so it doesn't tell who is subscribed
  return res.status(200).json({ success: true });
}
