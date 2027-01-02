import { isDefined, MedusaError } from "@medusajs/framework/utils";
import { StepResponse } from "@medusajs/framework/workflows-sdk";
import {
  addToCartWorkflow,
  createCartWorkflow,
  refreshCartItemsWorkflow,
  updateCartWorkflow,
  updateLineItemInCartWorkflow,
} from "@medusajs/medusa/core-flows";
import { getPersonalisation, PERSONALISATION_KEY } from "../../utils/personalisation";
import { keepPersonalisedLines, refreshPersonalisedLines } from "../steps/personalised-lines";

// Medusa's own cart routes accept any metadata. Only the add-personalised-item workflow, which also
// sets the price, may write a personalisation. These checks cover every route into the cart.

type Line = { metadata?: Record<string, unknown> | null; unit_price?: unknown };

const hasKey = (metadata: unknown) =>
  !!metadata && typeof metadata === "object" && PERSONALISATION_KEY in metadata;

const refuse = (): never => {
  throw new MedusaError(
    MedusaError.Types.NOT_ALLOWED,
    "A personalised item can't be added or changed this way"
  );
};

// The store routes drop a `unit_price`, so a line that has one comes from our own workflow
addToCartWorkflow.hooks.validate(async ({ input }) => {
  if ((input.items as Line[]).some((i) => hasKey(i.metadata) && !isDefined(i.unit_price))) refuse();
});

createCartWorkflow.hooks.validate(async ({ cart }) => {
  if (((cart.items ?? []) as Line[]).some((item) => hasKey(item.metadata))) refuse();
});

updateLineItemInCartWorkflow.hooks.validate(async ({ input, cart }) => {
  const { metadata } = input.update as Line;
  if (metadata === undefined) return;
  const item = cart.items?.find((line: { id: string }) => line.id === input.item_id);
  // Medusa replaces all metadata of the line
  if (hasKey(metadata) || getPersonalisation(item)) refuse();
});

updateCartWorkflow.hooks.validate(async ({ input, cart }, { container }) => {
  if (input.region_id && input.region_id !== cart.region?.id) {
    await keepPersonalisedLines(container, cart.id);
  }
});

// Runs before Medusa calculates prices, promotions and the amount to pay
refreshCartItemsWorkflow.hooks.setPricingContext(async ({ cart_id }, { container }) => {
  await refreshPersonalisedLines(container, cart_id);
  return new StepResponse(undefined);
});
