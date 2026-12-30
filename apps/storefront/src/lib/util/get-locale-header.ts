import { getLocale } from "@lib/data/locale-actions";

const LOCALE_COOKIE = /(?:^|;\s*)_medusa_locale=([^;]+)/;

export async function getLocaleHeader() {
  // `getLocale` is a server action. Calling it from the browser would add a
  // round trip to every API request, and the cookie is readable there.
  const locale =
    typeof window === "undefined"
      ? await getLocale()
      : (document.cookie.match(LOCALE_COOKIE)?.[1] ?? null);

  return { "x-medusa-locale": locale } as const;
}
