import { ApplicationMethodDTO, PromotionDTO, PromotionRuleDTO } from "@medusajs/framework/types";

export type OfferProduct = {
  id: string;
  discountable: boolean;
  collection_id: string | null;
  type_id: string | null;
  categories: { id: string }[];
  tags: { id: string }[];
};

export type OfferPlace = {
  region: { id: string; currency_code: string; countries: { iso_2: string }[] };
  salesChannelIds: string[];
};

/** Newer than Medusa's own type */
type Method = ApplicationMethodDTO & { line_item_min_quantity?: number | null };

/** What a rule can compare with. Each entry is a case that must pass, e.g. each country. */
type RuleValues = Record<string, string[][]>;

const getPlaceValues = ({ region, salesChannelIds }: OfferPlace): RuleValues => ({
  "region.id": [[region.id]],
  region_id: [[region.id]],
  currency_code: [[region.currency_code]],
  sales_channel_id: salesChannelIds.map((id) => [id]),
  "shipping_address.country_code": region.countries.map(({ iso_2 }) => [iso_2]),
});

const getProductValues = (product: OfferProduct): RuleValues => ({
  "items.product.id": [[product.id]],
  "items.product.collection_id": [product.collection_id ? [product.collection_id] : []],
  "items.product.type_id": [product.type_id ? [product.type_id] : []],
  "items.product.categories.id": [product.categories.map(({ id }) => id)],
  "items.product.tags.id": [product.tags.map(({ id }) => id)],
});

/** Compares the way Medusa does. An unknown rule, e.g. about the customer, doesn't pass. */
const passes = (rules: PromotionRuleDTO[] | undefined, known: RuleValues) =>
  (rules ?? []).every(({ attribute, operator, values }) => {
    const cases = known[attribute ?? ""];
    const wanted = new Set((values ?? []).map(({ value }) => value));
    if (!cases?.length || !wanted.size) return false;

    return cases.every((actual) => {
      if (operator === "in") return actual.some((value) => wanted.has(value));
      if (operator === "eq") return actual.length > 0 && actual.every((value) => wanted.has(value));
      if (operator === "ne") return actual.every((value) => !wanted.has(value));
      return false;
    });
  });

const isRunning = ({ campaign, limit, used }: PromotionDTO, now: Date) => {
  if (typeof limit === "number" && (used ?? 0) >= limit) return false;
  if (!campaign) return true;
  if (campaign.starts_at && new Date(campaign.starts_at) > now) return false;
  if (campaign.ends_at && new Date(campaign.ends_at) <= now) return false;

  const { budget } = campaign;
  if (!budget) return true;
  // Whether this shopper still gets the offer is only known for a limit on the number of uses.
  // Medusa refuses a discount that is bigger than what is left of a "spend" budget.
  if (budget.type !== "usage") return false;
  return !budget.limit || Number(budget.used ?? 0) < Number(budget.limit);
};

const explainBuyGet = (
  { buy_rules, target_rules, buy_rules_min_quantity, apply_to_quantity, max_quantity }: Method,
  discount: string,
  isFree: boolean,
  productValues: RuleValues
) => {
  if (!buy_rules?.length || !buy_rules_min_quantity || !apply_to_quantity || !max_quantity) {
    return null;
  }
  // "Buy a shirt, get a cap" would need the names of everything else in the offer
  if (!passes(buy_rules, productValues) || !passes(target_rules, productValues)) return null;

  const kind = isFree ? "free" : "discounted";
  return (
    `Buy ${buy_rules_min_quantity}, get ${apply_to_quantity} ${isFree ? "free" : `at ${discount}`}. ` +
    `At most ${max_quantity} ${kind} ${max_quantity === 1 ? "item" : "items"} per order.`
  );
};

/**
 * One sentence about an automatic promotion, for shoppers looking at this product. Null when
 * the offer doesn't apply, or when a short sentence wouldn't tell the whole truth.
 */
export const explainOffer = (
  promotion: PromotionDTO,
  product: OfferProduct,
  place: OfferPlace,
  now = new Date()
): string | null => {
  const method: Method | undefined = promotion.application_method;
  const currency = place.region.currency_code;
  if (!method || !promotion.is_automatic || promotion.status !== "active") return null;
  if (!isRunning(promotion, now) || !passes(promotion.rules, getPlaceValues(place))) return null;
  if (method.currency_code && method.currency_code !== currency) return null;

  const value = Number(method.value ?? 0);
  if (!(value > 0)) return null;
  const isPercentage = method.type === "percentage";
  const isFree = isPercentage && value >= 100;
  // The storefront writes its prices the same way
  const discount = isPercentage
    ? `${value}% off`
    : `${new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value)} off`;

  if (method.target_type === "shipping_methods") {
    // Rules here pick certain delivery options
    if (promotion.type !== "standard" || method.target_rules?.length) return null;
    return isFree ? "Free delivery" : `${discount} delivery`;
  }

  if (!product.discountable) return null;
  const productValues = getProductValues(product);
  if (promotion.type === "buyget") return explainBuyGet(method, discount, isFree, productValues);
  if (!passes(method.target_rules, productValues)) return null;

  const minimum = method.line_item_min_quantity ?? 1;
  const condition = minimum > 1 ? ` when you buy ${minimum} or more of the same option` : "";

  if (method.target_type === "items" && method.allocation === "each") {
    const quantity = method.max_quantity ?? 1;
    const each = isPercentage ? discount : `${discount} each`;
    return `${each}${condition}, for up to ${quantity} of each option`;
  }
  // "once" only counts for the cheapest items in the cart
  if (method.allocation === "once" || method.max_quantity) return null;
  if (isPercentage) return `${discount}${condition}`;
  if (condition) return null;
  return method.target_rules?.length ? `${discount}, once per order` : `${discount} your order`;
};
