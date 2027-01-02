import { MiddlewareRoute, validateAndTransformQuery } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const SizeGuideQuerySchema = z.object({ product_id: z.string().min(1) });

export type SizeGuideQuerySchema = z.infer<typeof SizeGuideQuerySchema>;

export const sizeGuideStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/size-guides",
    method: "GET",
    middlewares: [validateAndTransformQuery(SizeGuideQuerySchema, {})],
  },
];
