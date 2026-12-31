import {
  MiddlewareRoute,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const AdminListOnlinePaymentsSchema = z.object({
  status: z
    .enum(["pending", "paid", "completed", "needs_refund", "refunded", "expired"])
    .optional(),
  order_id: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type AdminListOnlinePaymentsSchema = z.infer<typeof AdminListOnlinePaymentsSchema>;

export const RefundOnlinePaymentSchema = z.object({ already_refunded: z.boolean().optional() });

export type RefundOnlinePaymentSchema = z.infer<typeof RefundOnlinePaymentSchema>;

export const onlinePaymentAdminMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/online-payments",
    method: "GET",
    middlewares: [validateAndTransformQuery(AdminListOnlinePaymentsSchema, { isList: true })],
  },
  {
    matcher: "/admin/online-payments/:id/refund",
    method: "POST",
    middlewares: [validateAndTransformBody(RefundOnlinePaymentSchema)],
  },
];
