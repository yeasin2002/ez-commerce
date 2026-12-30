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

/** Stops someone from trying many order numbers with one phone number, or the other way round. */
const limitLookups = rateLimit({
  max: 10,
  resetOnSuccess: true,
  getKeys: (req) => {
    const { order_number, contact } = (req as MedusaRequest<OrderLookupSchema>).validatedBody;
    return [`order:${order_number}`, `contact:${contact}`];
  },
});

export const orderLookupStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/order-lookup",
    method: "POST",
    middlewares: [validateAndTransformBody(OrderLookupSchema), limitLookups],
  },
];
