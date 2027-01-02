import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { LOYALTY_MODULE } from "../modules/loyalty";
import LoyaltyModuleService from "../modules/loyalty/service";
import { createCode } from "./steps/loyalty";

const createLoyaltyMemberStep = createStep(
  "create-loyalty-member",
  async ({ customer_id }: { customer_id: string }, { container }) => {
    const service: LoyaltyModuleService = container.resolve(LOYALTY_MODULE);
    const find = async () => (await service.listLoyaltyMembers({ customer_id }))[0];
    const existing = await find();
    if (existing) return new StepResponse(existing.referral_code);
    try {
      const member = await service.createLoyaltyMembers({ customer_id, referral_code: createCode(8) });
      return new StepResponse(member.referral_code);
    } catch (error) {
      // Another request was faster
      const other = await find();
      if (!other) throw error;
      return new StepResponse(other.referral_code);
    }
  }
);

/** Returns the customer's invite code. The first time, it makes one. */
export const createLoyaltyMemberWorkflow = createWorkflow(
  "create-loyalty-member",
  function (input: { customer_id: string }) {
    return new WorkflowResponse(createLoyaltyMemberStep(input));
  }
);
