import { MedusaStoreRequest } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

/** A database query on `product`, limited to what this publishable key's shoppers may see. */
export const publishedProducts = (req: MedusaStoreRequest) => {
  const database = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);

  return database("product")
    .where("product.status", "published")
    .whereNull("product.deleted_at")
    .whereExists(
      database("product_sales_channel")
        .select(database.raw("1"))
        .whereRaw("product_sales_channel.product_id = product.id")
        .whereNull("product_sales_channel.deleted_at")
        .whereIn("product_sales_channel.sales_channel_id", req.publishable_key_context.sales_channel_ids)
    );
};
