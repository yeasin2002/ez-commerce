import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const SendToCourierSchema = z.object({
  existing: z
    .object({
      consignment_id: z.string().trim().regex(/^\d{1,20}$/, "The consignment ID is a number"),
      tracking_code: z.string().trim().regex(/^[\w-]{3,50}$/, "Check the tracking code"),
    })
    .optional(),
});

export type SendToCourierSchema = z.infer<typeof SendToCourierSchema>;

export const orderCourierAdminMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/orders/:id/courier",
    method: "POST",
    middlewares: [validateAndTransformBody(SendToCourierSchema)],
  },
];
