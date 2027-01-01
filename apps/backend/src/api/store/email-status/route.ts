import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { isEmailEnabled } from "../../../emails/send";

/** Lets the storefront promise an email only when the store can send one. */
export const GET = (_req: MedusaRequest, res: MedusaResponse) => {
  res.json({ enabled: isEmailEnabled() });
};
