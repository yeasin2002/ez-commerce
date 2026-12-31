import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { rateLimit } from "../../utils/rate-limit";

/**
 * The other fields of the notification are ignored: we ask the gateway itself. Medusa refuses
 * unknown fields of a plain object, and `transform` turns that off.
 */
export const SslcommerzNotificationSchema = z
  .object({
    tran_id: z.string().min(1).max(30),
    val_id: z.string().min(1).max(50).optional().catch(undefined),
  })
  .transform((fields) => fields);

export type SslcommerzNotificationSchema = z.infer<typeof SslcommerzNotificationSchema>;

export const sslcommerzHookMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/hooks/sslcommerz/ipn",
    method: "POST",
    middlewares: [
      validateAndTransformBody(SslcommerzNotificationSchema),
      rateLimit({
        max: 60,
        getKeys: (req) => [(req.validatedBody as SslcommerzNotificationSchema).tran_id],
      }),
    ],
  },
];
