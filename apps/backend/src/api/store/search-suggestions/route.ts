import { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError, QueryContext } from "@medusajs/framework/utils";
import { publishedProducts } from "../../../utils/published-products";
import { searchTitles } from "../../../utils/search-titles";
import { SearchSuggestionsSchema } from "./middlewares";

const LIMIT = 6;

export async function GET(
  req: MedusaStoreRequest<unknown, SearchSuggestionsSchema>,
  res: MedusaResponse
) {
  const { q, region_id } = req.validatedQuery as SearchSuggestionsSchema;
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);

  const {
    data: [region],
  } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code"],
    filters: { id: region_id },
  });
  if (!region) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This region doesn't exist");
  }

  const all: { id: string; title: string }[] = await publishedProducts(req)
    .orderBy("product.title")
    .select("product.id", "product.title");
  const ids = searchTitles(all, q)
    .slice(0, LIMIT)
    .map(({ id }) => id);
  if (!ids.length) return res.status(200).json({ products: [] });

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "thumbnail", "variants.id", "variants.calculated_price.*"],
    filters: { id: ids },
    context: {
      variants: {
        calculated_price: QueryContext({
          region_id: region.id,
          currency_code: region.currency_code,
        }),
      },
    },
  });

  return res.status(200).json({
    products: ids.flatMap((id) => products.find((product) => product.id === id) ?? []),
  });
}
