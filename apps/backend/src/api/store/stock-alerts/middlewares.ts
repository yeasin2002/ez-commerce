import { MedusaRequest, MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { rateLimit } from "../../../utils/rate-limit";

export const CreateStockAlertSchema = z.object({
  variant_id: z.string().min(1).max(100),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  country_code: z
    .string()
    .regex(/^[a-z]{2}$/)
    .optional(),
  // Hidden in the form, so only bots fill it in
  website: z.string().max(500).optional(),
});

export type CreateStockAlertSchema = z.infer<typeof CreateStockAlertSchema>;

export const stockAlertStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/stock-alerts",
    method: "POST",
    middlewares: [
      validateAndTransformBody(CreateStockAlertSchema),
      rateLimit({
        max: 10,
        getKeys: (req) => [(req as MedusaRequest<CreateStockAlertSchema>).validatedBody.email],
      }),
      // By visitor, like the contact form
      rateLimit({ max: 30, getKeys: (req) => [req.ip] }),
    ],
  },
];
