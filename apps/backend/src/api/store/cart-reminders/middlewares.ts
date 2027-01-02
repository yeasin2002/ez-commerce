import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const RestoreCartSchema = z.object({ token: z.string().min(1).max(1000) });

export type RestoreCartSchema = z.infer<typeof RestoreCartSchema>;

export const cartReminderStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/cart-reminders/restore",
    method: "POST",
    middlewares: [validateAndTransformBody(RestoreCartSchema)],
  },
];
