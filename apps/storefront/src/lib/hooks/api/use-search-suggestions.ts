import {
  searchSuggestionsApi,
  type SearchSuggestion,
} from "@lib/api/search-suggestions";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useRegion } from "./use-regions";

const TYPING_PAUSE_MS = 250;
// The backend's own limits
const MIN_LENGTH = 2;
const MAX_LENGTH = 100;

/**
 * Products for a search term that is still being typed. Undefined until there is an answer.
 * Every term has its own query, so a late answer never replaces that of a newer term.
 */
export const useSearchSuggestions = (countryCode: string, term: string) => {
  const { region } = useRegion(countryCode);
  const typed = term.trim();
  const [settled, setSettled] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setSettled(typed), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  const isLongEnough = (text: string) =>
    text.length >= MIN_LENGTH && text.length <= MAX_LENGTH;

  const { data } = useQuery<SearchSuggestion[]>({
    queryKey: ["search-suggestions", settled, region?.id],
    queryFn: ({ signal }) =>
      searchSuggestionsApi
        .list(settled, region!.id, signal)
        .then(({ products }) => products),
    enabled: !!region && isLongEnough(settled) && isLongEnough(typed),
    staleTime: 60 * 1000,
    retry: false,
    // The list stays open while the next answer loads
    placeholderData: keepPreviousData,
  });

  return isLongEnough(typed) ? data : undefined;
};
