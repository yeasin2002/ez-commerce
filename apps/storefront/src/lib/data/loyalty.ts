"use server";

import type { Loyalty, Voucher } from "@lib/api/loyalty";
import { sdk } from "@lib/config";
import { FetchError } from "@medusajs/js-sdk";
import { getAuthHeaders } from "./cookies";

const PATH = "/store/customers/me/loyalty";

/** The customer's points and vouchers. Null when nobody is signed in. */
export const retrieveLoyalty = async (): Promise<Loyalty | null> => {
  const headers = await getAuthHeaders();
  if (!headers.authorization) return null;

  return sdk.client
    .fetch<Loyalty>(PATH, { headers, cache: "no-store" })
    .catch((error) => {
      if (error instanceof FetchError && error.status === 401) return null;
      throw error;
    });
};

// Errors are returned, because Next.js hides the message of a thrown one in
// production.
export type VoucherResult =
  { success: true; voucher: Voucher } | { success: false; error: string };

export const createVoucher = async (points: number): Promise<VoucherResult> => {
  try {
    const { voucher } = await sdk.client.fetch<{ voucher: Voucher }>(
      `${PATH}/vouchers`,
      { method: "POST", body: { points }, headers: await getAuthHeaders() },
    );
    return { success: true, voucher };
  } catch (error) {
    const { status, message } = error as Partial<FetchError>;
    if (status === 400 && message) return { success: false, error: message };
    if (status === 401) {
      return { success: false, error: "Please sign in again." };
    }
    console.error("[Loyalty Voucher Error]", error);
    return {
      success: false,
      error: "We couldn't swap your points. Please try again.",
    };
  }
};

export type ReferralResult =
  | { state: "added" }
  /** The store said no to this code. Trying again won't help. */
  | { state: "refused"; error: string }
  | { state: "failed"; error: string };

export const addReferralCode = async (
  code: string,
): Promise<ReferralResult> => {
  const headers = await getAuthHeaders();
  if (!headers.authorization) {
    return { state: "failed", error: "Please sign in again." };
  }

  try {
    await sdk.client.fetch(`${PATH}/referral`, {
      method: "POST",
      body: { code },
      headers,
    });
    return { state: "added" };
  } catch (error) {
    const { status, message } = error as Partial<FetchError>;
    if (status === 400) {
      return {
        state: "refused",
        error: message || "This invite code can't be used.",
      };
    }
    if (status === 401) {
      return { state: "failed", error: "Please sign in again." };
    }
    if (status === 429) {
      return {
        state: "failed",
        error: "Too many tries. Please wait a while and try again.",
      };
    }
    console.error("[Loyalty Referral Error]", error);
    return {
      state: "failed",
      error: "We couldn't reach the store. Please try again.",
    };
  }
};
