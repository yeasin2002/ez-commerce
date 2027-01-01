import "server-only";
import { cookies as nextCookies } from "next/headers";

export const getAuthHeaders = async (): Promise<
  { authorization: string } | Record<string, never>
> => {
  try {
    const cookies = await nextCookies();
    const token = cookies.get("_medusa_jwt")?.value;

    if (!token) {
      return {};
    }

    return { authorization: `Bearer ${token}` };
  } catch {
    return {};
  }
};

const GLOBAL_TAGS = [
  "products",
  "categories",
  "collections",
  "regions",
  "variants",
  "locales",
  "payment_providers",
  "fulfillment",
  "shippingOptions",
];

export const getCacheTag = async (tag: string): Promise<string> => {
  const isGlobal = GLOBAL_TAGS.some(
    (gt) => tag === gt || tag.startsWith(`${gt}-`),
  );

  if (isGlobal) {
    return tag;
  }

  try {
    const cookies = await nextCookies();
    const cacheId = cookies.get("_medusa_cache_id")?.value;

    if (!cacheId) {
      return "";
    }

    return `${tag}-${cacheId}`;
  } catch {
    return "";
  }
};

export const getCacheOptions = async (
  tag: string,
): Promise<{ tags: string[] } | Record<string, never>> => {
  if (typeof window !== "undefined") {
    return {};
  }

  const cacheTag = await getCacheTag(tag);

  if (!cacheTag) {
    return {};
  }

  return { tags: [`${cacheTag}`] };
};

export const setAuthToken = async (token: string) => {
  const cookies = await nextCookies();
  cookies.set("_medusa_jwt", token, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
};

export const removeAuthToken = async () => {
  const cookies = await nextCookies();
  cookies.set("_medusa_jwt", "", {
    maxAge: -1,
  });
};

export type PendingCustomer = {
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
};

// During the email verification flow the customer record isn't created until
// the customer verifies their email and logs in. We temporarily persist the
// extra signup fields in a cookie so they survive the customer leaving to open
// their inbox, and read them back when creating the customer at login.
export const setPendingCustomer = async (customer: PendingCustomer) => {
  const cookies = await nextCookies();
  cookies.set("_medusa_pending_customer", JSON.stringify(customer), {
    maxAge: 60 * 60 * 24,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
};

export const getPendingCustomer = async (): Promise<PendingCustomer | null> => {
  const cookies = await nextCookies();
  const value = cookies.get("_medusa_pending_customer")?.value;

  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as PendingCustomer;
  } catch {
    return null;
  }
};

export const removePendingCustomer = async () => {
  const cookies = await nextCookies();
  cookies.set("_medusa_pending_customer", "", {
    maxAge: -1,
  });
};

export type PendingVerification = { email: string; token: string };

// Requesting a new verification code needs the token returned by the login that
// was blocked. It is kept in an httpOnly cookie so the browser can't read it.
export const setPendingVerification = async (
  verification: PendingVerification,
) => {
  const cookies = await nextCookies();
  cookies.set("_medusa_pending_verification", JSON.stringify(verification), {
    maxAge: 60 * 60,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
};

export const getPendingVerification =
  async (): Promise<PendingVerification | null> => {
    const cookies = await nextCookies();
    const value = cookies.get("_medusa_pending_verification")?.value;

    if (!value) {
      return null;
    }

    try {
      return JSON.parse(value) as PendingVerification;
    } catch {
      return null;
    }
  };

export const removePendingVerification = async () => {
  const cookies = await nextCookies();
  cookies.set("_medusa_pending_verification", "", {
    maxAge: -1,
  });
};

export type SocialProvider = "google" | "facebook";

export type SocialLogin = {
  provider: SocialProvider;
  state: string;
  countryCode: string;
  toCheckout: boolean;
};

// Ties the answer from Google or Facebook to the browser that started the login.
export const setSocialLogin = async (login: SocialLogin) => {
  const cookies = await nextCookies();
  cookies.set("_medusa_social_login", JSON.stringify(login), {
    maxAge: 60 * 10,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
};

export const getSocialLogin = async (): Promise<SocialLogin | null> => {
  const cookies = await nextCookies();
  const value = cookies.get("_medusa_social_login")?.value;

  try {
    return value ? (JSON.parse(value) as SocialLogin) : null;
  } catch {
    return null;
  }
};

export const removeSocialLogin = async () => {
  const cookies = await nextCookies();
  cookies.set("_medusa_social_login", "", {
    maxAge: -1,
  });
};

export const getCartId = async () => {
  const cookies = await nextCookies();
  return cookies.get("_medusa_cart_id")?.value;
};

export const setCartId = async (cartId: string) => {
  const cookies = await nextCookies();
  cookies.set("_medusa_cart_id", cartId, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
};

export const removeCartId = async () => {
  const cookies = await nextCookies();
  cookies.set("_medusa_cart_id", "", {
    maxAge: -1,
  });
};
