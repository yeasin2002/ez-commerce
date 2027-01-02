import { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { explainOffer, OfferPlace, OfferProduct } from "../../../utils/explain-offer";
import { publishedProducts } from "../../../utils/published-products";
import { ListOffersSchema } from "./middlewares";

type Offer = { text: string; ends_at: string | null; product_ids: string[] };

/** The automatic promotions that apply to these products, as texts for shoppers. */
export async function GET(
  req: MedusaStoreRequest<unknown, ListOffersSchema>,
  res: MedusaResponse
) {
  const { product_id, region_id } = req.validatedQuery as ListOffersSchema;
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);

  const {
    data: [region],
  } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code", "countries.iso_2"],
    filters: { id: region_id },
  });
  if (!region) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This region doesn't exist");
  }

  const visible: { id: string }[] = await publishedProducts(req)
    .whereIn("product.id", product_id)
    .select("product.id");
  const promotions = await req.scope.resolve(Modules.PROMOTION).listPromotions(
    { is_automatic: true, status: ["active"] },
    {
      relations: [
        "rules.values",
        "application_method.target_rules.values",
        "application_method.buy_rules.values",
        "campaign.budget",
      ],
      order: { created_at: "ASC" },
    }
  );
  if (!visible.length || !promotions.length) return res.status(200).json({ offers: [] });

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "discountable", "collection_id", "type_id", "categories.id", "tags.id"],
    filters: { id: visible.map(({ id }) => id) },
  });

  const place = {
    region,
    salesChannelIds: req.publishable_key_context.sales_channel_ids,
  } as OfferPlace;
  const offers = new Map<string, Offer>();
  for (const promotion of promotions) {
    for (const product of products as OfferProduct[]) {
      const text = explainOffer(promotion, product, place);
      if (!text) continue;
      const endsAt = promotion.campaign?.ends_at;
      const ends_at = endsAt ? new Date(endsAt).toISOString() : null;
      // Two promotions that read the same are one offer to a shopper
      const key = `${text}|${ends_at}`;
      const offer = offers.get(key) ?? { text, ends_at, product_ids: [] };
      if (!offer.product_ids.includes(product.id)) offer.product_ids.push(product.id);
      offers.set(key, offer);
    }
  }

  return res.status(200).json({ offers: [...offers.values()] });
}
