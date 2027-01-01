import { createHash, timingSafeEqual } from "node:crypto";
import {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
  validateAndTransformBody,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

/** `transform` lets the other fields of the notification through, which Medusa would refuse. */
export const SteadfastNotificationSchema = z
  .object({
    consignment_id: z.coerce.string().min(1).max(20),
    status: z.string().trim().toLowerCase().min(1).max(50).optional(),
  })
  .transform((fields) => fields);

export type SteadfastNotificationSchema = z.infer<typeof SteadfastNotificationSchema>;

const hash = (value: string) => createHash("sha256").update(value).digest();

const checkToken = (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  const token = process.env.STEADFAST_WEBHOOK_TOKEN;
  const received = req.headers.authorization ?? "";
  if (!token || !timingSafeEqual(hash(received), hash(`Bearer ${token}`))) {
    return res.status(401).json({ status: "error", message: "Unauthorized" });
  }
  return next();
};

export const steadfastHookMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/hooks/steadfast",
    method: "POST",
    middlewares: [checkToken, validateAndTransformBody(SteadfastNotificationSchema)],
  },
];
