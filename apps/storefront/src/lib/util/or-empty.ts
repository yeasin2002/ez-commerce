/** For pages that still make sense when one of their lists can't be loaded. */
export const orEmpty = <T>(list: Promise<T[]>): Promise<T[]> =>
  list.catch((error) => {
    console.error("[Storefront] A list could not be loaded", error);
    return [];
  });
