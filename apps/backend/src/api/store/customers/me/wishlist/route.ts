import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { addWishlistItemsWorkflow } from "../../../../../workflows/add-wishlist-items";
import { listWishlistProductIds } from "./helpers";
import { AddWishlistItemsSchema } from "./middlewares";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const product_ids = await listWishlistProductIds(req.scope, req.auth_context.actor_id);

  return res.status(200).json({ product_ids });
}

/** Takes one product, or the whole list a guest saved in the browser. */
export async function POST(
  req: AuthenticatedMedusaRequest<AddWishlistItemsSchema>,
  res: MedusaResponse
) {
  const customer_id = req.auth_context.actor_id;
  await addWishlistItemsWorkflow(req.scope).run({
    input: { customer_id, product_ids: req.validatedBody.product_ids },
  });

  return res.status(200).json({ product_ids: await listWishlistProductIds(req.scope, customer_id) });
}
