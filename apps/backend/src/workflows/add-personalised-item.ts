import { MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { addToCartWorkflow } from "@medusajs/medusa/core-flows";
import { checkPersonalisationText, getPersonalisationOffer } from "../utils/personalisation";
import { loadCart, loadVariant, toPersonalisedLine } from "./steps/personalised-lines";

export type AddPersonalisedItemInput = {
  cart_id: string;
  variant_id: string;
  quantity: number;
  name?: string;
  number?: string;
};

const preparePersonalisedItemStep = createStep(
  "prepare-personalised-item",
  async (input: AddPersonalisedItemInput, { container }) => {
    const cart = await loadCart(container, input.cart_id);
    if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found");

    const variant = await loadVariant(container, cart, input.variant_id, input.quantity);
    const offer = getPersonalisationOffer(variant?.product, cart.currency_code);
    if (!variant?.price || !offer) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "This product can't be personalised at the moment"
      );
    }
    const text = checkPersonalisationText(offer, input);
    if (text.error !== undefined) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, text.error);
    }

    return new StepResponse({
      variant_id: input.variant_id,
      quantity: input.quantity,
      ...toPersonalisedLine(variant.price, {
        title: offer.title,
        name: text.name,
        number: text.number,
        price: offer.price,
        currency_code: cart.currency_code,
      }),
    });
  }
);

/** Medusa checks the stock, and adds to the line with the same text when there is one. */
export const addPersonalisedItemWorkflow = createWorkflow(
  "add-personalised-item",
  function (input: AddPersonalisedItemInput) {
    const item = preparePersonalisedItemStep(input);
    addToCartWorkflow.runAsStep({
      input: transform({ input, item }, ({ input, item }) => ({
        cart_id: input.cart_id,
        items: [item],
      })) as never,
    });
    return new WorkflowResponse(undefined);
  }
);
