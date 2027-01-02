import { MiddlewareRoute, validateAndTransformQuery } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { rateLimit } from "../../../utils/rate-limit";

export const SearchSuggestionsSchema = z.object({
  q: z.string().trim().min(2).max(100),
  region_id: z.string().min(1),
});

export type SearchSuggestionsSchema = z.infer<typeof SearchSuggestionsSchema>;

/**
 * The browser asks, so this is the visitor. High, because every pause in typing is a request and
 * mobile networks share one address between many people.
 */
const limitByVisitor = rateLimit({ max: 1500, getKeys: (req) => [req.ip] });

export const searchSuggestionStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/search-suggestions",
    method: "GET",
    middlewares: [validateAndTransformQuery(SearchSuggestionsSchema, {}), limitByVisitor],
  },
];
