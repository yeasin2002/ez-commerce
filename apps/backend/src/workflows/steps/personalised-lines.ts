import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  PriceListType,
  QueryContext,
} from "@medusajs/framework/utils";
import {
  getPersonalisation,
  getPersonalisationOffer,
  Personalisation,
  PERSONALISATION_KEY,
} from "../../utils/personalisation";

/*
 * Medusa never updates the price of a line that has its own price. So a personalised line gets the
 * current price of the variant plus the price of the personalisation here, whenever Medusa
 * refreshes the cart. That is after every change: of quantities, country, customer or promo codes.
 */

const CART_FIELDS = [
  "id",
  "completed_at",
  "currency_code",
  "region_id",
  "sales_channel_id",
  "customer_id",
  "customer.id",
  "customer.groups.id",
  "items.id",
  "items.variant_id",
  "items.quantity",
  "items.unit_price",
  "items.product_title",
  "items.metadata",
];

export const loadCart = async (container: MedusaContainer, id: string) => {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: CART_FIELDS,
    filters: { id },
  });
  return data[0];
};

type Cart = Awaited<ReturnType<typeof loadCart>>;

/** A variant with its product and what it costs in this cart now. Price lists can depend on the quantity. */
export const loadVariant = async (
  container: MedusaContainer,
  cart: Cart,
  variantId: string,
  quantity: number
) => {
  const {
    data: [variant],
  } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "variant",
    fields: ["id", "product.metadata", "calculated_price.*"],
    filters: { id: variantId },
    context: {
      calculated_price: QueryContext({
        currency_code: cart.currency_code,
        region_id: cart.region_id,
        sales_channel_id: cart.sales_channel_id,
        customer_id: cart.customer_id,
        customer: cart.customer,
        quantity,
      }),
    },
  });
  if (!variant) return undefined;

  const { calculated_price, product } = variant as unknown as {
    product?: { metadata?: Record<string, unknown> | null };
    calculated_price?: {
      calculated_amount: number | null;
      original_amount: number | null;
      is_calculated_price_tax_inclusive?: boolean;
      calculated_price?: { price_list_type?: string | null };
    };
  };
  const amount = calculated_price?.calculated_amount;
  if (amount === null || amount === undefined) return { product, price: undefined };

  const original = calculated_price?.original_amount;
  const isSale = calculated_price?.calculated_price?.price_list_type === PriceListType.SALE;
  return {
    product,
    price: {
      amount: Number(amount),
      // Struck through next to the sale price, as Medusa does for normal lines
      compare_at: isSale && original && Number(original) !== Number(amount) ? Number(original) : null,
      is_tax_inclusive: !!calculated_price?.is_calculated_price_tax_inclusive,
    },
  };
};

type VariantPrice = NonNullable<NonNullable<Awaited<ReturnType<typeof loadVariant>>>["price"]>;

/** What a line costs and remembers. The same for a new line and for a refreshed one. */
export const toPersonalisedLine = (variantPrice: VariantPrice, personalisation: Personalisation) => {
  const extra = personalisation.price ?? 0;
  return {
    unit_price: variantPrice.amount + extra,
    compare_at_unit_price:
      variantPrice.compare_at === null ? null : variantPrice.compare_at + extra,
    is_tax_inclusive: variantPrice.is_tax_inclusive,
    metadata: { [PERSONALISATION_KEY]: personalisation },
  };
};

export const refreshPersonalisedLines = async (container: MedusaContainer, cartId: string) => {
  const cart = await loadCart(container, cartId);
  if (!cart || cart.completed_at) return;

  const updates: Record<string, unknown>[] = [];
  for (const item of cart.items ?? []) {
    const personalisation = getPersonalisation(item);
    if (!item || !personalisation || !item.variant_id) continue;

    const variant = await loadVariant(container, cart, item.variant_id, Number(item.quantity));
    const isSameCurrency = personalisation.currency_code === cart.currency_code;
    if (!variant?.price) {
      // The customer must still be able to change the rest of the cart
      if (isSameCurrency) continue;
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `${item.product_title} is not for sale in this country`
      );
    }
    const offer = getPersonalisationOffer(variant.product, cart.currency_code);
    updates.push({
      id: item.id,
      is_custom_price: true,
      ...toPersonalisedLine(variant.price, {
        ...personalisation,
        // Switched off: the line keeps its price, and can't be ordered
        price: offer?.price ?? (isSameCurrency ? personalisation.price : null),
        currency_code: cart.currency_code,
      }),
    });
  }
  if (updates.length) {
    await container.resolve(Modules.CART).updateLineItems(updates as never);
  }
};

/** Medusa removes lines with their own price when the country changes. These ones get a new price. */
export const keepPersonalisedLines = async (container: MedusaContainer, cartId: string) => {
  const cart = await loadCart(container, cartId);
  const updates = (cart?.items ?? [])
    .filter((item) => getPersonalisation(item))
    .map((item) => ({ id: item!.id, is_custom_price: false }));
  if (updates.length) {
    await container.resolve(Modules.CART).updateLineItems(updates as never);
  }
};

/** Throws when staff no longer offer the personalisation of a line in this cart. */
export const checkPersonalisedLines = async (container: MedusaContainer, cartId: string) => {
  const cart = await loadCart(container, cartId);
  for (const item of cart?.items ?? []) {
    const personalisation = getPersonalisation(item);
    if (!item?.variant_id || !personalisation) continue;

    const {
      data: [variant],
    } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "variant",
      fields: ["product.metadata"],
      filters: { id: item.variant_id },
    });
    if (
      personalisation.price === null ||
      !getPersonalisationOffer(variant?.product, cart.currency_code)
    ) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `${personalisation.title} is no longer offered for ${item.product_title}. Please remove it from your cart.`
      );
    }
  }
};
