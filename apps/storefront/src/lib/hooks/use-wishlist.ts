import { setWishlisted, syncWishlist } from "@lib/data/wishlist";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";

export const WISHLIST_QUERY_KEY = ["wishlist"] as const;

const STORAGE_KEY = "wishlist";
const CHANGE_EVENT = "wishlist-change";
// The most the backend takes at once
const SYNC_LIMIT = 500;

// "storage" covers other tabs, the custom event covers this one.
const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
};

const readStorage = () => localStorage.getItem(STORAGE_KEY) ?? "[]";

const readBrowserIds = (): string[] => JSON.parse(readStorage());

const saveBrowserIds = (ids: string[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  window.dispatchEvent(new Event(CHANGE_EVENT));
};

/**
 * Loads the account's wishlist. Products saved in the browser move into the account and leave
 * the browser only once they are there, so the next person on it doesn't see them.
 */
const loadAccountWishlist = async () => {
  let accountIds: string[] | null;
  let browserIds: string[];
  do {
    browserIds = readBrowserIds().slice(0, SYNC_LIMIT);
    accountIds = await syncWishlist(browserIds);
    if (!accountIds) return null;
    if (browserIds.length > 0) {
      const moved = new Set(browserIds);
      saveBrowserIds(readBrowserIds().filter((id) => !moved.has(id)));
    }
    // Something may have been saved while the request was running
  } while (readBrowserIds().length > 0);
  return accountIds;
};

/**
 * Signs out without leaving the customer's list behind for the next person on this browser.
 * Products that didn't reach the account yet, for example after a lost connection, move first.
 */
export const signOutWithWishlist = async (
  queryClient: QueryClient,
  signOut: () => Promise<void>,
) => {
  if (readBrowserIds().length > 0) await loadAccountWishlist().catch(() => {});
  try {
    await signOut();
  } finally {
    // A list that is still loading would come back after this
    await queryClient.cancelQueries({ queryKey: WISHLIST_QUERY_KEY });
    queryClient.setQueryData(WISHLIST_QUERY_KEY, null);
    saveBrowserIds([]);
  }
};

/** Saved product IDs: from the account when signed in, otherwise from this browser. */
export function useWishlist() {
  const {
    data: accountIds,
    isError,
    refetch,
  } = useQuery({
    queryKey: WISHLIST_QUERY_KEY,
    queryFn: loadAccountWishlist,
    // Another tab may have signed out
    refetchOnWindowFocus: "always",
  });
  // Unknown while rendering on the server
  const stored = useSyncExternalStore(subscribe, readStorage, () => null);
  const browserIds = useMemo<string[]>(
    () => JSON.parse(stored ?? "[]"),
    [stored],
  );

  return {
    ids: accountIds ?? browserIds,
    isInAccount: !!accountIds,
    isReady: accountIds !== undefined,
    isError: isError && accountIds === undefined,
    refetch,
  };
}

/** Whether one product is saved, and changing that. */
export function useWishlistItem(productId: string) {
  const queryClient = useQueryClient();
  const { ids, isInAccount } = useWishlist();

  const change = useMutation({
    // Without a connection it fails right away instead of waiting for one
    networkMode: "always",
    mutationFn: async (isSaved: boolean) => {
      const accountIds = await setWishlisted(productId, isSaved);
      queryClient.setQueryData(WISHLIST_QUERY_KEY, accountIds);
      if (!accountIds) throw new Error("The session has expired");
    },
  });

  // Shows the new state while it is being saved, and the old one again if that fails
  const isSaved = change.isPending ? change.variables : ids.includes(productId);

  const toggle = () => {
    if (isInAccount) return change.mutate(!isSaved);
    // A visitor. Before the account has loaded this works too: the list is merged into it.
    const browserIds = readBrowserIds();
    saveBrowserIds(
      isSaved
        ? browserIds.filter((id) => id !== productId)
        : [...browserIds, productId],
    );
  };

  return { isSaved, toggle, isError: change.isError, reset: change.reset };
}
