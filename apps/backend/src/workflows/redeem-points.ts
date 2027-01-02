import { MedusaError, PromotionStatus } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  acquireLockStep,
  createPromotionsWorkflow,
  releaseLockStep,
} from "@medusajs/medusa/core-flows";
import { LOYALTY_MODULE } from "../modules/loyalty";
import LoyaltyModuleService from "../modules/loyalty/service";
import { LOYALTY_CURRENCY } from "../utils/loyalty";
import { createCode, getLoyaltySettings } from "./steps/loyalty";

export type RedeemPointsInput = { customer_id: string; points: number };

const prepareVoucherStep = createStep(
  "prepare-voucher",
  async ({ customer_id, points }: RedeemPointsInput, { container }) => {
    const refuse = (message: string): never => {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
    };
    const { is_enabled, min_redeem_points, point_value } = await getLoyaltySettings(container);
    if (!is_enabled) refuse("Points can't be used right now");
    if (points < min_redeem_points) refuse(`Use at least ${min_redeem_points} points`);
    const balance = await container
      .resolve<LoyaltyModuleService>(LOYALTY_MODULE)
      .getBalance(customer_id);
    if (points > balance) refuse("You don't have enough points");

    return new StepResponse({ code: `PTS-${createCode(10)}`, amount: points * point_value });
  }
);

const takePointsStep = createStep(
  "take-points",
  async (
    { customer_id, points, code, amount }: RedeemPointsInput & { code: string; amount: number },
    { container }
  ) => {
    const service: LoyaltyModuleService = container.resolve(LOYALTY_MODULE);
    const entry = await service.createLoyaltyEntries({
      customer_id,
      type: "redeemed",
      points: -points,
      voucher_code: code,
      voucher_amount: amount,
      key: `redeemed:${code}`,
    });
    return new StepResponse(entry.id, entry.id);
  },
  async (id, { container }) => {
    if (id) await container.resolve<LoyaltyModuleService>(LOYALTY_MODULE).deleteLoyaltyEntries(id);
  }
);

/** Swaps points for a promo code that works once, and only for this customer. */
export const redeemPointsWorkflow = createWorkflow(
  "redeem-points",
  function (input: RedeemPointsInput) {
    // Two requests at once must not spend the same points
    const lockKey = transform({ input }, ({ input }) => `loyalty:${input.customer_id}`);
    acquireLockStep({ key: lockKey, timeout: 10, ttl: 60 });

    const voucher = prepareVoucherStep(input);
    takePointsStep(
      transform({ input, voucher }, ({ input, voucher }) => ({
        customer_id: input.customer_id,
        points: input.points,
        code: voucher.code,
        amount: voucher.amount,
      }))
    );
    createPromotionsWorkflow.runAsStep({
      input: transform({ input, voucher }, ({ input, voucher }) => ({
        promotionsData: [
          {
            code: voucher.code,
            type: "standard" as const,
            status: PromotionStatus.ACTIVE,
            is_automatic: false,
            limit: 1,
            rules: [
              { attribute: "customer.id", operator: "eq" as const, values: [input.customer_id] },
            ],
            application_method: {
              type: "fixed" as const,
              target_type: "items" as const,
              allocation: "across" as const,
              value: voucher.amount,
              currency_code: LOYALTY_CURRENCY,
            },
          },
        ],
      })),
    });

    releaseLockStep({ key: lockKey });
    return new WorkflowResponse(
      transform({ voucher }, ({ voucher }) => ({
        code: voucher.code,
        amount: voucher.amount,
        currency_code: LOYALTY_CURRENCY,
      }))
    );
  }
);
