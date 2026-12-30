import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { removeWishlistItemWorkflow } from "../../../../../../workflows/remove-wishlist-item";
import { listWishlistProductIds } from "../helpers";

export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customer_id = req.auth_context.actor_id;
  await removeWishlistItemWorkflow(req.scope).run({
    input: { customer_id, product_id: req.params.product_id },
  });

  return res.status(200).json({ product_ids: await listWishlistProductIds(req.scope, customer_id) });
}
