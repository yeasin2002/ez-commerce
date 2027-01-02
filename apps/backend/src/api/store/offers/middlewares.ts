import { MiddlewareRoute, validateAndTransformQuery } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const ListOffersSchema = z.object({
  /** One or more IDs with commas between them */
  product_id: z
    .string()
    .transform((ids) => [...new Set(ids.split(",").filter(Boolean))])
    .pipe(z.array(z.string()).min(1).max(100)),
  region_id: z.string().min(1),
});

export type ListOffersSchema = z.infer<typeof ListOffersSchema>;

export const offerStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/offers",
    method: "GET",
    middlewares: [validateAndTransformQuery(ListOffersSchema, {})],
  },
];
