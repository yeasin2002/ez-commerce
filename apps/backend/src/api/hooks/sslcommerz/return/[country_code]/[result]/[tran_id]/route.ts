import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { storefrontUrl } from "../../../../../../../emails/links";

/**
 * Where the gateway sends the customer's browser, with a POST from its own site. A browser leaves out
 * the storefront's cookies then, so the storefront page asks for the result itself.
 */
function returnToStore(req: MedusaRequest, res: MedusaResponse) {
  const { country_code, result, tran_id } = req.params;
  const country = /^[a-z]{2}$/.test(country_code) ? country_code : "bd";
  const url = `${storefrontUrl()}/${country}/checkout/payment/${encodeURIComponent(tran_id)}`;
  return res.redirect(303, result === "success" ? url : `${url}?result=stopped`);
}

export { returnToStore as GET, returnToStore as POST };
