"use server";

import { sdk } from "@lib/config";
import { HttpTypes } from "@medusajs/types";
import { FetchError } from "@medusajs/js-sdk";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import {
  getAuthHeaders,
  getCacheTag,
  getCartId,
  getPendingCustomer,
  getPendingVerification,
  getSocialLogin,
  removeAuthToken,
  removeCartId,
  removePendingCustomer,
  removePendingVerification,
  removeSocialLogin,
  setAuthToken,
  setPendingCustomer,
  setPendingVerification,
  setSocialLogin,
  type SocialProvider,
} from "./cookies";

export type CustomerAuthState =
  | { state: "error"; error: string }
  | { state: "verification_required"; email: string }
  | { state: "success" }
  | null;

export type CustomerActionResult = { success: boolean; error: string | null };

export type CustomerWithOrders = HttpTypes.StoreCustomer & {
  orders?: { id: string; is_draft_order?: boolean }[];
};

// Turns a failed customer request into a message that can be shown to the user.
function toActionError(err: unknown): CustomerActionResult {
  const { status, message } = err as Partial<FetchError>;

  if (status === 401) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  return {
    success: false,
    error:
      status === 400 && message
        ? message
        : "Something went wrong and your change wasn't made. Please try again.",
  };
}

// Requests a verification email/code for the given customer.
// Returns whether the backend accepted the request.
async function requestVerificationEmail(
  email: string,
  token: string,
): Promise<boolean> {
  try {
    await sdk.auth.verification.request(
      {
        entity_id: email,
        entity_type: "email",
      },
      {
        authorization: `Bearer ${token}`,
      },
    );
    return true;
  } catch (err) {
    console.warn(
      `[Storefront Auth Notice] Verification request skipped/failed:`,
      err instanceof Error ? err.message : String(err),
    );
    return false;
  }
}

export const retrieveCustomer =
  async (): Promise<CustomerWithOrders | null> => {
    const authHeaders = await getAuthHeaders();

    if (!authHeaders) return null;

    const headers = {
      ...authHeaders,
    };

    return await sdk.client
      .fetch<{ customer: CustomerWithOrders }>(`/store/customers/me`, {
        method: "GET",
        query: {
          fields: "+orders.id,+orders.is_draft_order",
        },
        headers,
        cache: "no-store",
      })
      .then(({ customer }) => customer)
      .catch((error) => {
        // Only a rejected token means signed out. An outage must not look like one.
        if (error instanceof FetchError && error.status === 401) return null;
        throw error;
      });
  };

export const updateCustomer = async (
  body: HttpTypes.StoreUpdateCustomer,
): Promise<CustomerActionResult> => {
  try {
    await sdk.store.customer.update(body, {}, await getAuthHeaders());
  } catch (err) {
    return toActionError(err);
  }

  refresh();
  return { success: true, error: null };
};

export const changePassword = async (
  currentPassword: string,
  newPassword: string,
): Promise<CustomerActionResult> => {
  try {
    const { token } = await sdk.client.fetch<{ token: string }>(
      "/store/customers/me/password",
      {
        method: "POST",
        headers: await getAuthHeaders(),
        body: { current_password: currentPassword, new_password: newPassword },
      },
    );
    // Every older sign-in has stopped working, including the one used here
    await setAuthToken(token);
    return { success: true, error: null };
  } catch (err) {
    return toActionError(err);
  }
};

export async function signup(
  _currentState: unknown,
  formData: FormData,
): Promise<CustomerAuthState> {
  const password = formData.get("password") as string;
  const customerForm = {
    email: (formData.get("email") as string)?.trim().toLowerCase(),
    first_name: (formData.get("first_name") as string)?.trim(),
    last_name: (formData.get("last_name") as string)?.trim(),
    phone: (formData.get("phone") as string)?.trim(),
  };

  try {
    await sdk.auth.register("customer", "emailpass", {
      email: customerForm.email,
      password,
    });
  } catch (error) {
    const fetchError = error as FetchError;
    // An existing identity (for example, if registered previously or with admin)
    // is expected; the customer can log in to link a customer record.
    if (
      fetchError.statusText !== "Unauthorized" &&
      !fetchError.message
        ?.toLowerCase()
        .includes("identity with email already exists") &&
      !String(error).toLowerCase().includes("already exists")
    ) {
      console.error("[Storefront Auth Register Error]", error);
      return { state: "error", error: fetchError.message || String(error) };
    }
  }

  // Persist the extra signup fields temporarily in cookies.
  await setPendingCustomer(customerForm);

  // Continue by logging in.
  return completeLogin(customerForm.email, password);
}

export async function login(
  _currentState: unknown,
  formData: FormData,
): Promise<CustomerAuthState> {
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const password = formData.get("password") as string;

  return completeLogin(email, password);
}

// Logs the customer in and reconciles the customer record.
async function completeLogin(
  email: string,
  password: string,
): Promise<CustomerAuthState> {
  let result: Awaited<ReturnType<typeof sdk.auth.login>>;

  try {
    result = await sdk.auth.login("customer", "emailpass", { email, password });
  } catch (error) {
    console.error("[Storefront Auth Login Error]", error);
    const message = error instanceof Error ? error.message : String(error);
    return {
      state: "error",
      error: message.includes("Invalid")
        ? "Invalid email or password"
        : message,
    };
  }

  // A `location` is returned by third-party auth providers
  if (typeof result === "object" && "location" in result) {
    return {
      state: "error",
      error: "This login method isn't supported directly by email/password.",
    };
  }

  // The backend requires email verification
  if (
    typeof result === "object" &&
    "verification_required" in result &&
    result.verification_required
  ) {
    try {
      if ("token" in result && result.token) {
        await setPendingVerification({ email, token: result.token });
        await requestVerificationEmail(email, result.token);
      }
    } catch (err) {
      console.warn(
        "[Storefront Auth] Failed to trigger verification email:",
        err,
      );
    }
    return { state: "verification_required", email };
  }

  if (typeof result !== "string") {
    return {
      state: "error",
      error: "Authentication requires additional steps that aren't supported.",
    };
  }

  let token = result;

  // Verify if a customer record exists for this auth identity
  const customerExists = await sdk.store.customer
    .retrieve({}, { authorization: `Bearer ${token}` })
    .then(() => true)
    .catch(() => false);

  if (!customerExists) {
    const pending = await getPendingCustomer();

    try {
      await sdk.store.customer.create(
        {
          email,
          first_name: pending?.first_name || "",
          last_name: pending?.last_name || "",
          phone: pending?.phone || "",
        },
        {},
        { authorization: `Bearer ${token}` },
      );

      // Re-login to receive the customer-bound JWT token
      token = (await sdk.auth.login("customer", "emailpass", {
        email,
        password,
      })) as string;
    } catch (error) {
      console.error("[Storefront Auth Profile Creation Error]", error);
      return { state: "error", error: String(error) };
    }

    await removePendingCustomer();
  }

  await removePendingVerification();
  await startSession(token);

  return { state: "success" };
}

async function startSession(token: string) {
  await setAuthToken(token);

  const customerCacheTag = await getCacheTag("customers");
  updateTag(customerCacheTag);

  try {
    await transferCart();
  } catch (error) {
    console.warn("[Storefront Cart Transfer Warning]", error);
  }
}

const PROVIDER_NAMES = { google: "Google", facebook: "Facebook" };

// Returns the address of the sign-in page of Google or Facebook.
export async function startSocialLogin(
  provider: SocialProvider,
  countryCode: string,
  toCheckout: boolean,
): Promise<{ location: string } | { error: string }> {
  if (!/^[a-z]{2}$/.test(countryCode)) return { error: "Unknown country." };
  if (!Object.hasOwn(PROVIDER_NAMES, provider)) {
    return { error: "Unknown sign-in." };
  }

  try {
    const result = await sdk.auth.login("customer", provider, {});
    if (typeof result === "object" && "location" in result) {
      const state = new URL(result.location).searchParams.get("state")!;
      await setSocialLogin({ provider, state, countryCode, toCheckout });
      return { location: result.location };
    }
  } catch (error) {
    console.error("[Social Login Error]", error);
  }
  return {
    error: `${PROVIDER_NAMES[provider]} sign-in isn't available right now.`,
  };
}

export type SocialLoginResult =
  | { state: "error"; error?: string }
  | { state: "success"; destination: string; passwordRemoved: boolean };

// Finishes the login after Google or Facebook sends the customer back.
export async function finishSocialLogin(
  provider: SocialProvider,
  code: string,
  state: string,
): Promise<SocialLoginResult> {
  const pending = await getSocialLogin();
  await removeSocialLogin();

  // Only accepts the answer to a login that this browser started. Otherwise a
  // prepared link could sign someone in to another person's account.
  if (
    !code ||
    !pending ||
    pending.provider !== provider ||
    pending.state !== state
  ) {
    return { state: "error" };
  }

  try {
    const token = await sdk.auth.callback("customer", provider, {
      code,
      state,
    });
    if (typeof token !== "string") return { state: "error" };

    const headers = { authorization: `Bearer ${token}` };
    const { password_removed } = await sdk.client.fetch<{
      password_removed: boolean;
    }>(`/store/customers/${pending.provider}`, { method: "POST", headers });

    // The first token doesn't know the customer yet
    const session = await sdk.auth.refresh(headers);
    if (!("token" in session) || "mfa_required" in session) {
      return { state: "error" };
    }
    await startSession(session.token);

    return {
      state: "success",
      destination: `/${pending.countryCode}/${pending.toCheckout ? "checkout" : "account"}`,
      passwordRemoved: password_removed,
    };
  } catch (error) {
    console.error("[Social Login Error]", error);
    // The store explains why an account can't be connected
    const { status, message } = error as Partial<FetchError>;
    return { state: "error", error: status === 400 ? message : undefined };
  }
}

const isEmailEnabled = async () => {
  const { enabled } = await sdk.client.fetch<{ enabled: boolean }>(
    "/store/email-status",
    { cache: "no-store" },
  );
  return enabled;
};

// Request password reset for a customer identifier (email).
// `emailEnabled` tells whether the store can send the link at all.
export async function requestPasswordReset(
  email: string,
  countryCode: string,
): Promise<{ success: boolean; emailEnabled?: boolean; error?: string }> {
  const normalizedEmail = email?.trim().toLowerCase();

  try {
    const emailEnabled = await isEmailEnabled();
    await sdk.auth.resetPassword("customer", "emailpass", {
      identifier: normalizedEmail,
      metadata: { country_code: countryCode },
    });
    return { success: true, emailEnabled };
  } catch (error) {
    console.error("[Password Reset Request Error]", error);
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
}

// Reset password with the token from the emailed link
export async function resetPasswordWithToken(
  token: string,
  newPassword: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    await sdk.auth.updateProvider(
      "customer",
      "emailpass",
      {
        password: newPassword,
      },
      token.trim(),
    );
    return { success: true };
  } catch (error) {
    if (error instanceof FetchError && error.status === 401) {
      return {
        success: false,
        error:
          "This reset link has expired or was already used. Please request a new one.",
      };
    }
    console.error("[Password Update Error]", error);
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
}

// Confirms a verification code or token
export async function confirmEmailVerification(
  code: string,
): Promise<{ success: boolean; error?: string }> {
  const trimmedCode = code?.trim();

  try {
    await sdk.auth.verification.confirm({ code: trimmedCode });
    return { success: true };
  } catch (error) {
    console.error("[Verification Confirm Error]", error);
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
}

// Request a new verification code. Only works after a login or signup that was
// blocked by verification, because the backend needs the token from that attempt.
export async function resendVerificationCode(
  email: string,
): Promise<{ success: boolean; emailEnabled?: boolean; error?: string }> {
  const pending = await getPendingVerification();

  if (!pending || pending.email !== email?.trim().toLowerCase()) {
    return {
      success: false,
      error: "Please sign in again to request a new code.",
    };
  }

  const requested = await requestVerificationEmail(
    pending.email,
    pending.token,
  );

  return requested
    ? { success: true, emailEnabled: await isEmailEnabled() }
    : {
        success: false,
        error: "We couldn't request a new code. Please sign in again.",
      };
}

export async function signout(countryCode: string) {
  try {
    await sdk.auth.logout();
  } catch (err) {
    console.warn("[Storefront Signout Notice]", err);
  }

  await removeAuthToken();

  const customerCacheTag = await getCacheTag("customers");
  updateTag(customerCacheTag);

  await removeCartId();

  const cartCacheTag = await getCacheTag("carts");
  updateTag(cartCacheTag);

  redirect(`/${countryCode}/login`);
}

export async function transferCart() {
  const cartId = await getCartId();

  if (!cartId) {
    return;
  }

  const headers = await getAuthHeaders();

  await sdk.store.cart.transferCart(cartId, {}, headers);

  const cartCacheTag = await getCacheTag("carts");
  updateTag(cartCacheTag);
}

const ADDRESS_FIELDS = [
  "first_name",
  "last_name",
  "company",
  "address_1",
  "address_2",
  "city",
  "postal_code",
  "province",
  "country_code",
  "phone",
] as const;

// Only includes the fields the form contains, so an update leaves the others
// unchanged. Defaults come from the form ("true"/"false") or `currentState`.
function readAddress(
  currentState: Record<string, unknown>,
  formData: FormData,
): HttpTypes.StoreCreateCustomerAddress {
  const address: HttpTypes.StoreCreateCustomerAddress = {};

  for (const field of ADDRESS_FIELDS) {
    const value = formData.get(field);
    if (typeof value === "string") {
      address[field] = value.trim();
    }
  }

  const readDefault = (field: string, stateKey: string) =>
    formData.has(field)
      ? formData.get(field) === "true"
      : (currentState[stateKey] as boolean | undefined);

  address.is_default_shipping = readDefault(
    "is_default_shipping",
    "isDefaultShipping",
  );
  address.is_default_billing = readDefault(
    "is_default_billing",
    "isDefaultBilling",
  );

  return address;
}

export const addCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData,
): Promise<CustomerActionResult> => {
  try {
    await sdk.store.customer.createAddress(
      readAddress(currentState, formData),
      {},
      await getAuthHeaders(),
    );
  } catch (err) {
    return toActionError(err);
  }

  refresh();
  return { success: true, error: null };
};

export const deleteCustomerAddress = async (
  addressId: string,
): Promise<CustomerActionResult> => {
  try {
    await sdk.store.customer.deleteAddress(addressId, await getAuthHeaders());
  } catch (err) {
    return toActionError(err);
  }

  refresh();
  return { success: true, error: null };
};

export const updateCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData,
): Promise<CustomerActionResult> => {
  const addressId =
    (currentState.addressId as string) || (formData.get("addressId") as string);

  if (!addressId) {
    return { success: false, error: "Address ID is required" };
  }

  try {
    await sdk.store.customer.updateAddress(
      addressId,
      readAddress(currentState, formData),
      {},
      await getAuthHeaders(),
    );
  } catch (err) {
    return toActionError(err);
  }

  refresh();
  return { success: true, error: null };
};
