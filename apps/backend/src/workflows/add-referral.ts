import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { LOYALTY_MODULE } from "../modules/loyalty";
import LoyaltyModuleService from "../modules/loyalty/service";
import { getLoyaltySettings, hasDeliveredOrder } from "./steps/loyalty";

export type AddReferralInput = { customer_id: string; code: string };

/** Only new customers can be invited, and only once. */
export const canAddReferral = async (container: MedusaContainer, customer_id: string) => {
  const { is_enabled, referral_points } = await getLoyaltySettings(container);
  if (!is_enabled || !referral_points) return false;
  const service: LoyaltyModuleService = container.resolve(LOYALTY_MODULE);
  const [referral] = await service.listLoyaltyReferrals({ friend_id: customer_id });
  return !referral && !(await hasDeliveredOrder(container, customer_id));
};

const addReferralStep = createStep(
  "add-referral",
  async ({ customer_id, code }: AddReferralInput, { container }) => {
    const refuse = (message: string): never => {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
    };
    const service: LoyaltyModuleService = container.resolve(LOYALTY_MODULE);
    if (!(await canAddReferral(container, customer_id))) {
      refuse("An invite code is only for new customers, and works once");
    }
    const [referrer] = await service.listLoyaltyMembers({ referral_code: code.toUpperCase() });
    if (!referrer) refuse("We don't know this invite code");
    if (referrer.customer_id === customer_id) refuse("You can't use your own invite code");
    // Two people who invite each other would both be paid twice
    const [reverse] = await service.listLoyaltyReferrals({
      friend_id: referrer.customer_id,
      referrer_id: customer_id,
    });
    if (reverse) refuse("You invited this person, so you can't use their code");

    const referral = await service.createLoyaltyReferrals({
      friend_id: customer_id,
      referrer_id: referrer.customer_id,
    });
    return new StepResponse(referral, referral.id);
  },
  async (id, { container }) => {
    if (id) await container.resolve<LoyaltyModuleService>(LOYALTY_MODULE).deleteLoyaltyReferrals(id);
  }
);

export const addReferralWorkflow = createWorkflow(
  "add-referral",
  function (input: AddReferralInput) {
    return new WorkflowResponse(addReferralStep(input));
  }
);
