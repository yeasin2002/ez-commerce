import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { randomUUID } from "crypto";
import { isEmailEnabled, sendEventEmails } from "../../../../../emails/send";
import { TestNewsletterSchema } from "../../middlewares";

export async function POST(req: MedusaRequest<TestNewsletterSchema>, res: MedusaResponse) {
  if (!isEmailEnabled()) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Set up email (SMTP) first");
  }
  // With its own id, because staff may send several tests
  const result = await sendEventEmails(req.scope, "newsletter.test", {
    id: randomUUID(),
    newsletter_id: req.params.id,
    email: req.validatedBody.email,
  });
  if (result === "failed") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "The test email couldn't be sent. Check the address and the email settings."
    );
  }
  res.json({ success: true });
}
