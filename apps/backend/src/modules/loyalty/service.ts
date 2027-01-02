import { MedusaService } from "@medusajs/framework/utils";
import LoyaltyEntry from "./models/loyalty-entry";
import LoyaltyMember from "./models/loyalty-member";
import LoyaltyReferral from "./models/loyalty-referral";

class LoyaltyModuleService extends MedusaService({
  LoyaltyEntry,
  LoyaltyMember,
  LoyaltyReferral,
}) {
  /** Can be negative, when points were spent before a return took them back */
  async getBalance(customer_id: string) {
    const entries = await this.listLoyaltyEntries({ customer_id }, { select: ["points"], take: null });
    return entries.reduce((sum, { points }) => sum + points, 0);
  }
}

export default LoyaltyModuleService;
