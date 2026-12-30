import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework";
import { z } from "@medusajs/framework/zod";

export const ChangePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(8),
});

export type ChangePasswordSchema = z.infer<typeof ChangePasswordSchema>;

// Medusa already requires customer auth for /store/customers/me*
export const customerPasswordStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/customers/me/password",
    method: "POST",
    middlewares: [validateAndTransformBody(ChangePasswordSchema)],
  },
];
