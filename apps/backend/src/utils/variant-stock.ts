import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, getVariantAvailability } from "@medusajs/framework/utils";

/**
 * Whether each option can be bought in a sales channel, counted like the product page does.
 * Options that aren't for sale there are left out.
 */
export const getVariantStock = async (
  container: MedusaContainer,
  variantIds: string[],
  salesChannelId: string
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "product_variant",
    fields: [
      "id",
      "manage_inventory",
      "allow_backorder",
      "product.status",
      "product.sales_channels.id",
    ],
    filters: { id: variantIds },
  });
  const forSale = data.filter(
    ({ product }) =>
      product?.status === "published" &&
      product.sales_channels?.some((channel) => channel?.id === salesChannelId)
  );
  if (!forSale.length) return new Map<string, "in_stock" | "sold_out">();

  const availability = await getVariantAvailability(query, {
    variant_ids: forSale.map(({ id }) => id),
    sales_channel_id: salesChannelId,
  });
  return new Map(
    forSale.map(({ id, manage_inventory, allow_backorder }) => [
      id,
      !manage_inventory || allow_backorder || (availability[id]?.availability ?? 0) > 0
        ? ("in_stock" as const)
        : ("sold_out" as const),
    ])
  );
};
