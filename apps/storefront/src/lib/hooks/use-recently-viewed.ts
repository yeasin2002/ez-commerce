import { useEffect, useMemo, useSyncExternalStore } from "react";

const STORAGE_KEY = "recently-viewed";
const LIMIT = 12;

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

// Browsers can block storage, and anything can be stored in it
const readStorage = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

const parseIds = (stored: string | null): string[] => {
  try {
    const ids: unknown = JSON.parse(stored ?? "[]");
    return Array.isArray(ids)
      ? ids.filter((id) => typeof id === "string" && id !== "").slice(0, LIMIT)
      : [];
  } catch {
    return [];
  }
};

/** Saves this product as viewed on this device. Returns the others, last viewed first. */
export const useRecentlyViewed = (currentProductId: string): string[] => {
  // Unknown while rendering on the server
  const stored = useSyncExternalStore(subscribe, readStorage, () => null);

  useEffect(() => {
    const others = parseIds(readStorage()).filter(
      (id) => id !== currentProductId,
    );
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([currentProductId, ...others].slice(0, LIMIT)),
      );
    } catch {
      // Storage is full or blocked, so this product isn't remembered
    }
  }, [currentProductId]);

  return useMemo(
    () =>
      parseIds(stored)
        .filter((id) => id !== currentProductId)
        .slice(0, LIMIT - 1),
    [stored, currentProductId],
  );
};
