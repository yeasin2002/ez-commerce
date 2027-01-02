import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import { openToken } from "../../../../emails/link-token";
import { getPersonalisation } from "../../../../utils/personalisation";
import { RestoreCartSchema } from "../middlewares";

/**
 * Only the products of the cart. Its id would open the address as well, and an email can be
 * forwarded. The storefront adds the products to the cart of whoever opened the link.
 */
export async function POST(req: MedusaRequest<RestoreCartSchema>, res: MedusaResponse) {
  const id = openToken(req.scope, "restore_cart", req.validatedBody.token);
  const { data } = id
    ? await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "cart",
        fields: [
          "completed_at",
          "items.variant_id",
          "items.quantity",
          "items.product_title",
          "items.variant_title",
          "items.metadata",
        ],
        filters: { id },
      })
    : { data: [] };
  const [cart] = data;
  if (!cart || cart.completed_at) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This cart is no longer available");
  }

  res.json({
    items: (cart.items ?? []).flatMap((item) => {
      if (!item?.variant_id) return [];
      const text = getPersonalisation(item);
      return [
        {
          variant_id: item.variant_id,
          quantity: Number(item.quantity),
          title: [item.product_title, item.variant_title].filter(Boolean).join(", "),
          personalisation: text ? { name: text.name, number: text.number } : null,
        },
      ];
    }),
  });
}
