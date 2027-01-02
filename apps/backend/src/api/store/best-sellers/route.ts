import { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { publishedProducts } from "../../../utils/published-products";
import { ListBestSellersSchema } from "./middlewares";

/** IDs of the products that sold, most sold first. The `update-sold-counts` job counts them. */
export async function GET(
  req: MedusaStoreRequest<unknown, ListBestSellersSchema>,
  res: MedusaResponse
) {
  const products: { id: string }[] = await publishedProducts(req)
    // Staff can edit metadata, so it may not be a number
    .whereRaw("product.metadata->>'sold_count' ~ '^[1-9][0-9]{0,8}$'")
    .orderByRaw("length(product.metadata->>'sold_count') desc, product.metadata->>'sold_count' desc")
    .orderBy("product.id")
    .limit(req.validatedQuery.limit as number)
    .select("product.id");

  return res.status(200).json({ product_ids: products.map(({ id }) => id) });
}
