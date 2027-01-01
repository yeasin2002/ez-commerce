import {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
  validateAndTransformBody,
} from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";

export const CancelOrderSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export type CancelOrderSchema = z.infer<typeof CancelOrderSchema>;

export const RequestReturnSchema = z.object({
  items: z
    .array(z.object({ id: z.string().min(1), quantity: z.number().int().positive() }))
    .min(1)
    .max(100)
    .refine((items) => new Set(items.map(({ id }) => id)).size === items.length, {
      message: "Each item can be listed only once",
    }),
  reason_id: z.string().min(1).optional(),
  note: z.string().trim().max(500).optional(),
});

export type RequestReturnSchema = z.infer<typeof RequestReturnSchema>;

/**
 * Medusa's own return route is open to anyone who knows an order ID, and it accepts items that were
 * never delivered. Customers use /store/customers/me/orders/:id/returns instead.
 */
const blockOpenReturns = (_req: MedusaRequest, _res: MedusaResponse, _next: MedusaNextFunction) => {
  throw new MedusaError(
    MedusaError.Types.NOT_ALLOWED,
    "Sign in and request the return from your order page."
  );
};

// Medusa already requires customer auth for /store/customers/me*
export const customerOrderStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/customers/me/orders/:id/cancel",
    method: "POST",
    middlewares: [validateAndTransformBody(CancelOrderSchema)],
  },
  {
    matcher: "/store/customers/me/orders/:id/returns",
    method: "POST",
    middlewares: [validateAndTransformBody(RequestReturnSchema)],
  },
  { matcher: "/store/returns", method: "POST", middlewares: [blockOpenReturns] },
];
