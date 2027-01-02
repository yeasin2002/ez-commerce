import type { LoyaltyProgram } from "@lib/api/loyalty";
import { convertToLocale } from "@lib/util/money";

/** "first order" with the minimum amount, when there is one. */
export const describeFirstOrder = (program: LoyaltyProgram) =>
  program.referral_min_order > 0
    ? `first order of ${convertToLocale({
        amount: program.referral_min_order,
        currency_code: program.currency_code,
      })} or more`
    : "first order";

export const formatPoints = (points: number) =>
  `${points.toLocaleString("en-US")} ${Math.abs(points) === 1 ? "point" : "points"}`;
