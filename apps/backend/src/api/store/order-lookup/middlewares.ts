import { MedusaRequest, MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { normalizePhone } from "../../../utils/phone";
import { rateLimit } from "../../../utils/rate-limit";

export const OrderLookupSchema = z.object({
  order_number: z
    .string()
    .trim()
    .regex(/^#?\d{1,9}$/, "Enter the number of your order, for example 1024")
    .transform((value) => Number(value.replace("#", ""))),
  contact: z
    .string()
    .trim()
    .min(6)
    .max(254)
    .transform((value) => (value.includes("@") ? value.toLowerCase() : normalizePhone(value))),
});

export type OrderLookupSchema = z.infer<typeof OrderLookupSchema>;

/** Stops someone from trying many order numbers with one email or phone number. */
const limitByContact = rateLimit({
  max: 10,
  resetOnSuccess: true,
  getKeys: (req) => [(req as MedusaRequest<OrderLookupSchema>).validatedBody.contact],
});

/**
 * Stops someone from trying many phone numbers with one order number. Higher, because anyone can use
 * it up for the real buyer. Guessing one of 700 million phone numbers would still take centuries.
 */
const limitByOrder = rateLimit({
  max: 100,
  getKeys: (req) => [String((req as MedusaRequest<OrderLookupSchema>).validatedBody.order_number)],
});

export const orderLookupStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/order-lookup",
    method: "POST",
    middlewares: [validateAndTransformBody(OrderLookupSchema), limitByContact, limitByOrder],
  },
];
