import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { rateLimit } from "../../../utils/rate-limit";

export const StartOnlinePaymentSchema = z.object({
  country_code: z.string().regex(/^[a-z]{2}$/),
  /** Needed once an earlier payment for this cart arrived and goes back */
  pay_again: z.boolean().optional(),
});

export type StartOnlinePaymentSchema = z.infer<typeof StartOnlinePaymentSchema>;

export const onlinePaymentStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/carts/:id/online-payment",
    method: "POST",
    middlewares: [
      validateAndTransformBody(StartOnlinePaymentSchema),
      rateLimit({ max: 20, getKeys: (req) => [req.params.id] }),
    ],
  },
  {
    matcher: "/store/online-payments/:tran_id/confirm",
    method: "POST",
    // The storefront asks every few seconds while a payment is being processed
    middlewares: [rateLimit({ max: 60, getKeys: (req) => [req.params.tran_id] })],
  },
];
