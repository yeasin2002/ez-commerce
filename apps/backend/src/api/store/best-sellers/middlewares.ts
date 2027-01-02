import { MiddlewareRoute, validateAndTransformQuery } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const ListBestSellersSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type ListBestSellersSchema = z.infer<typeof ListBestSellersSchema>;

export const bestSellerStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/best-sellers",
    method: "GET",
    middlewares: [validateAndTransformQuery(ListBestSellersSchema, {})],
  },
];
