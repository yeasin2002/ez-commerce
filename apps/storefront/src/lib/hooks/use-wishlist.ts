import { useMemo, useSyncExternalStore } from "react";

const STORAGE_KEY = "wishlist";
const CHANGE_EVENT = "wishlist-change";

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

/** Product IDs saved in this browser. */
export function useWishlist() {
  // Unknown while rendering on the server
  const stored = useSyncExternalStore(subscribe, readStorage, () => null);
  const ids = useMemo<string[]>(() => JSON.parse(stored ?? "[]"), [stored]);

  const toggle = (id: string) => {
    const next = ids.includes(id)
      ? ids.filter((saved) => saved !== id)
      : [...ids, id];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };

  return { ids, isReady: stored !== null, toggle };
}
