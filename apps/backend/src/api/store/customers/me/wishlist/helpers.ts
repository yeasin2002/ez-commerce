import { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils";

/** Saved products, newest first. Leaves out deleted and unpublished ones. */
export const listWishlistProductIds = async (container: MedusaContainer, customerId: string) => {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "wishlist_item",
    fields: ["product_id", "product.status"],
    filters: { customer_id: customerId },
    pagination: { order: { created_at: "DESC", id: "DESC" } },
  });
  return data
    .filter(({ product }) => product?.status === ProductStatus.PUBLISHED)
    .map(({ product_id }) => product_id);
};
