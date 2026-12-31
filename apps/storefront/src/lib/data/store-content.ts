import "server-only";
import { STORE_CONTENT_DEFAULTS, type StoreContent } from "@/config";
import { sdk } from "@lib/config";

/** The owner's texts and images. Whatever is missing keeps its default. */
export const getStoreContent = async (): Promise<StoreContent> => {
  const saved = await sdk.client
    .fetch<{ store_content?: Partial<StoreContent> }>("/store/store-content", {
      next: { revalidate: 60, tags: ["store-content"] },
      cache: "force-cache",
    })
    .then(({ store_content }) => store_content)
    .catch((error) => {
      console.error(
        "[Storefront] The store content could not be loaded",
        error,
      );
      return undefined;
    });

  return Object.fromEntries(
    Object.entries(STORE_CONTENT_DEFAULTS).map(([section, defaults]) => [
      section,
      { ...defaults, ...saved?.[section as keyof StoreContent] },
    ]),
  ) as StoreContent;
};
