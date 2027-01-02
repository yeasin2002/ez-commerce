import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { LOYALTY_MODULE } from "../../../../../modules/loyalty";
import LoyaltyModuleService from "../../../../../modules/loyalty/service";
import { canAddReferral } from "../../../../../workflows/add-referral";
import { createLoyaltyMemberWorkflow } from "../../../../../workflows/create-loyalty-member";
import {
  getLoyaltyProgram,
  listLoyaltyEntries,
  listVouchers,
} from "../../../../../workflows/steps/loyalty";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customer_id = req.auth_context.actor_id;
  const service: LoyaltyModuleService = req.scope.resolve(LOYALTY_MODULE);
  const [program, balance, entries, vouchers, member, referrals, can_add_referral] =
    await Promise.all([
      getLoyaltyProgram(req.scope),
      service.getBalance(customer_id),
      listLoyaltyEntries(req.scope, customer_id),
      listVouchers(req.scope, customer_id),
      createLoyaltyMemberWorkflow(req.scope).run({ input: { customer_id } }),
      service.listLoyaltyReferrals({ referrer_id: customer_id }, { take: null }),
      canAddReferral(req.scope, customer_id),
    ]);

  return res.status(200).json({
    program,
    balance,
    entries,
    vouchers,
    referral: {
      code: member.result,
      friends: referrals.length,
      rewarded: referrals.filter(({ order_id }) => order_id).length,
    },
    can_add_referral,
  });
}
