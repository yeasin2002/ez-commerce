// The admin page can't bundle @medusajs/framework/zod, which loads server code.
// eslint-disable-next-line @medusajs/zod-import-source
import { z } from "zod";

// Shared by the API and the admin page "Loyalty".

/** The store_content document that holds the settings */
export const LOYALTY_KEY = "loyalty";

/** Points are only earned and spent in this currency */
export const LOYALTY_CURRENCY = "bdt";

const wholeNumber = (min: number, max: number) =>
  z
    .number({ error: "Enter a number" })
    .int("Use a whole number")
    .min(min, `Use ${min} or more`)
    .max(max, `Use ${max} or less`);

export const loyaltySettingsSchema = z.object({
  is_enabled: z.boolean(),
  spend_per_point: wholeNumber(1, 100_000),
  point_value: wholeNumber(1, 10_000),
  min_redeem_points: wholeNumber(1, 1_000_000),
  referral_points: wholeNumber(0, 100_000),
  referral_min_order: wholeNumber(0, 10_000_000),
});

export type LoyaltySettings = z.infer<typeof loyaltySettingsSchema>;

export const LOYALTY_DEFAULTS: LoyaltySettings = {
  is_enabled: false,
  spend_per_point: 100,
  point_value: 1,
  min_redeem_points: 50,
  referral_points: 100,
  referral_min_order: 500,
};

export type LoyaltyEntryType =
  | "earned"
  | "redeemed"
  | "voucher_returned"
  | "referral"
  | "adjusted";

type OrderItem = {
  quantity: unknown;
  total: unknown;
  detail: {
    delivered_quantity: unknown;
    return_received_quantity: unknown;
    return_dismissed_quantity: unknown;
  };
};

/** What the customer paid for the products they received and kept. Delivery doesn't count. */
export const getKeptValue = (order: { canceled_at?: unknown; items: OrderItem[] }) => {
  if (order.canceled_at) return 0;
  return order.items.reduce((sum, { quantity, total, detail }) => {
    const returned =
      Number(detail.return_received_quantity) + Number(detail.return_dismissed_quantity);
    const kept = Math.max(0, Number(detail.delivered_quantity) - returned);
    // Medusa's total already leaves out returned items
    const charged = Number(quantity) - returned;
    return charged > 0 ? sum + (Number(total) / charged) * kept : sum;
  }, 0);
};

/** Rounded first, because 3 x 33.33 must not miss a point by a tiny fraction. */
export const getPoints = (value: number, spendPerPoint: number) =>
  Math.floor(Math.round(value * 100) / 100 / spendPerPoint);
