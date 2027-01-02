import { ContainerRegistrationKeys, generateEntityId, MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { getVariantStock } from "../utils/variant-stock";

export type CreateStockAlertInput = {
  email: string;
  variant_id: string;
  sales_channel_id: string;
  country_code?: string;
};

const checkSoldOutStep = createStep(
  "check-sold-out",
  async ({ variant_id, sales_channel_id }: CreateStockAlertInput, { container }) => {
    const stock = (await getVariantStock(container, [variant_id], sales_channel_id)).get(variant_id);
    if (!stock) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "This product option isn't available");
    }
    if (stock === "in_stock") {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "This option is in stock");
    }
    return new StepResponse(stock);
  }
);

// Nothing runs after it, so there is nothing to undo
const createStockAlertStep = createStep(
  "create-stock-alert",
  async (input: CreateStockAlertInput, { container }) => {
    // The unique index refuses a second open request, also when both arrive at once
    await container
      .resolve(ContainerRegistrationKeys.PG_CONNECTION)("stock_alert")
      .insert({ id: generateEntityId(undefined, "salert"), ...input })
      .onConflict()
      .ignore();
    return new StepResponse({ success: true });
  }
);

export const createStockAlertWorkflow = createWorkflow(
  "create-stock-alert",
  function (input: CreateStockAlertInput) {
    checkSoldOutStep(input);
    return new WorkflowResponse(createStockAlertStep(input));
  }
);
