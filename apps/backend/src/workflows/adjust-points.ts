import { randomUUID } from "node:crypto";
import { MedusaError, Modules } from "@medusajs/framework/utils";
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { LOYALTY_MODULE } from "../modules/loyalty";
import LoyaltyModuleService from "../modules/loyalty/service";

export type AdjustPointsInput = { customer_id: string; points: number; note: string };

const adjustPointsStep = createStep(
  "adjust-points",
  async ({ customer_id, points, note }: AdjustPointsInput, { container }) => {
    const customer = await container.resolve(Modules.CUSTOMER).retrieveCustomer(customer_id);
    if (!customer.has_account) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only customers with an account have points");
    }
    const service: LoyaltyModuleService = container.resolve(LOYALTY_MODULE);
    const entry = await service.createLoyaltyEntries({
      customer_id,
      type: "adjusted",
      points,
      note,
      key: `adjusted:${randomUUID()}`,
    });
    return new StepResponse(entry, entry.id);
  },
  async (id, { container }) => {
    if (id) await container.resolve<LoyaltyModuleService>(LOYALTY_MODULE).deleteLoyaltyEntries(id);
  }
);

/** Staff correct a balance. The note tells the customer why. */
export const adjustPointsWorkflow = createWorkflow(
  "adjust-points",
  function (input: AdjustPointsInput) {
    return new WorkflowResponse(adjustPointsStep(input));
  }
);
