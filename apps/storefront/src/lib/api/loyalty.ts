import { sdk } from "@lib/config";

export type LoyaltyProgram = {
  is_enabled: boolean;
  currency_code: string;
  /** One point for each time this amount is spent. */
  spend_per_point: number;
  /** What one point is worth. */
  point_value: number;
  min_redeem_points: number;
  /** For each of the two people. 0 means referrals are off. */
  referral_points: number;
  referral_min_order: number;
};

export type LoyaltyEntry = {
  id: string;
  type: "earned" | "redeemed" | "voucher_returned" | "referral" | "adjusted";
  points: number;
  created_at: string;
  order_display_id: number | null;
  note: string | null;
};

export type Voucher = { code: string; amount: number; currency_code: string };

export type Loyalty = {
  program: LoyaltyProgram;
  /** Can be negative after a return. */
  balance: number;
  entries: LoyaltyEntry[];
  /** Not used in an order yet. */
  vouchers: Voucher[];
  referral: { code: string; friends: number; rewarded: number };
  can_add_referral: boolean;
};

export const loyaltyApi = {
  program: () =>
    sdk.client.fetch<{ program: LoyaltyProgram }>("/store/loyalty"),
};
