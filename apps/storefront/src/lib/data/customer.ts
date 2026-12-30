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
  removeAuthToken,
  removeCartId,
  removePendingCustomer,
  removePendingVerification,
  setAuthToken,
  setPendingCustomer,
  setPendingVerification,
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
    console.log(
      `\x1b[32m[Storefront Auth]\x1b[0m Verification code requested for: \x1b[1m\x1b[36m${email}\x1b[0m`,
    );
    return true;
  } catch (err) {
    console.warn(
      `\x1b[33m[Storefront Auth Notice]\x1b[0m Verification request skipped/failed:`,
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
          fields: "*orders",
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
    await sdk.client.fetch("/store/customers/me/password", {
      method: "POST",
      headers: await getAuthHeaders(),
      body: { current_password: currentPassword, new_password: newPassword },
    });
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

  console.log(
    `\n\x1b[35m[Storefront Auth]\x1b[0m Registering customer account: \x1b[1m\x1b[36m${customerForm.email}\x1b[0m`,
  );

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
      !fetchError.message?.toLowerCase().includes("identity with email already exists") &&
      !String(error).toLowerCase().includes("already exists")
    ) {
      console.error("\x1b[31m[Storefront Auth Register Error]\x1b[0m", error);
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

  console.log(
    `\n\x1b[35m[Storefront Auth]\x1b[0m Logging in: \x1b[1m\x1b[36m${email}\x1b[0m`,
  );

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
    console.error("\x1b[31m[Storefront Auth Login Error]\x1b[0m", error);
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
    console.log(
      `\n\x1b[33m⚡ [Storefront Auth Verification Required]\x1b[0m for: \x1b[1m${email}\x1b[0m`,
    );
    try {
      if ("token" in result && result.token) {
        await setPendingVerification({ email, token: result.token });
        await requestVerificationEmail(email, result.token);
      }
    } catch (err) {
      console.warn("[Storefront Auth] Failed to trigger verification email:", err);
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
      console.error("\x1b[31m[Storefront Auth Profile Creation Error]\x1b[0m", error);
      return { state: "error", error: String(error) };
    }

    await removePendingCustomer();
  }

  await setAuthToken(token);
  await removePendingVerification();

  const customerCacheTag = await getCacheTag("customers");
  updateTag(customerCacheTag);

  try {
    await transferCart();
  } catch (error) {
    console.warn("\x1b[33m[Storefront Cart Transfer Warning]\x1b[0m", error);
  }

  console.log(`\x1b[32m✔ [Storefront Auth Success]\x1b[0m Authenticated \x1b[1m${email}\x1b[0m`);
  return { state: "success" };
}

// Request password reset for a customer identifier (email)
export async function requestPasswordReset(
  email: string,
): Promise<{ success: boolean; error?: string }> {
  const normalizedEmail = email?.trim().toLowerCase();

  console.log("\n\x1b[35m============================================================\x1b[0m");
  console.log(`\x1b[33m🔑 [PASSWORD RESET INITIATED]\x1b[0m for: \x1b[1m\x1b[36m${normalizedEmail}\x1b[0m`);
  console.log("\x1b[90m(If no email service is hooked up yet, check the backend terminal for the generated reset token)\x1b[0m");
  console.log("\x1b[35m============================================================\x1b[0m\n");

  try {
    await sdk.auth.resetPassword("customer", "emailpass", {
      identifier: normalizedEmail,
    });
    return { success: true };
  } catch (error) {
    console.error("\x1b[31m[Password Reset Request Error]\x1b[0m", error);
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
}

// Reset password with token received via email/terminal
export async function resetPasswordWithToken(
  token: string,
  newPassword: string,
): Promise<{ success: boolean; error?: string }> {
  console.log(
    `\n\x1b[35m[Storefront Auth]\x1b[0m Updating password with reset token...`,
  );

  try {
    await sdk.auth.updateProvider(
      "customer",
      "emailpass",
      {
        password: newPassword,
      },
      token.trim(),
    );
    console.log(`\x1b[32m✔ [Password Reset Successful]\x1b[0m Password updated.`);
    return { success: true };
  } catch (error) {
    console.error("\x1b[31m[Password Update Error]\x1b[0m", error);
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
}

// Confirms a verification code or token
export async function confirmEmailVerification(
  code: string,
): Promise<{ success: boolean; error?: string }> {
  const trimmedCode = code?.trim();

  console.log(
    `\n\x1b[35m[Storefront Auth]\x1b[0m Confirming verification code: \x1b[1m\x1b[33m${trimmedCode}\x1b[0m`,
  );

  try {
    await sdk.auth.verification.confirm({ code: trimmedCode });
    console.log(`\x1b[32m✔ [Verification Confirmed]\x1b[0m Code valid.`);
    return { success: true };
  } catch (error) {
    console.error("\x1b[31m[Verification Confirm Error]\x1b[0m", error);
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
}

// Request a new verification code. Only works after a login or signup that was
// blocked by verification, because the backend needs the token from that attempt.
export async function resendVerificationCode(
  email: string,
): Promise<{ success: boolean; error?: string }> {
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
    ? { success: true }
    : {
        success: false,
        error: "We couldn't request a new code. Please sign in again.",
      };
}

// Verify phone code
export async function verifyPhoneCode(
  code: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    await sdk.auth.verification.confirm({
      code: code?.trim(),
      code_provider: "phone",
    });
    return { success: true };
  } catch (error) {
    console.warn("\x1b[33m[Phone Verification Notice]\x1b[0m", error);
    return { success: false, error: "Invalid verification code" };
  }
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
