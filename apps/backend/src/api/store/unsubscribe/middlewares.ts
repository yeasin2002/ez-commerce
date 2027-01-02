import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const UnsubscribeSchema = z.object({ token: z.string().min(1).max(1000) });

export type UnsubscribeSchema = z.infer<typeof UnsubscribeSchema>;

export const unsubscribeStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/unsubscribe",
    method: "POST",
    middlewares: [validateAndTransformBody(UnsubscribeSchema)],
  },
];
