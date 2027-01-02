import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { unsubscribeLink } from "../../../emails/links";
import { unsubscribeWorkflow } from "../../../workflows/unsubscribe";

const getToken = ({ query }: MedusaRequest) => (typeof query.token === "string" ? query.token : "");

/** The unsubscribe button of Gmail and other mail apps (RFC 8058). */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await unsubscribeWorkflow(req.scope).run({ input: { token: getToken(req) } });
  res.json(result);
}

/** Older mail apps open the address instead. Opening it changes nothing: the page asks first. */
export function GET(req: MedusaRequest, res: MedusaResponse) {
  res.redirect(unsubscribeLink(getToken(req)));
}
