import { MedusaRequest, MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { rateLimit } from "../../../utils/rate-limit";

export const CreateSubscriberSchema = z.object({
  email: z.string().email(),
});

export type CreateSubscriberSchema = z.infer<typeof CreateSubscriberSchema>;

export const newsletterStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/newsletter",
    method: "POST",
    middlewares: [
      validateAndTransformBody(CreateSubscriberSchema),
      rateLimit({
        max: 10,
        getKeys: (req) => [
          (req as MedusaRequest<CreateSubscriberSchema>).validatedBody.email.toLowerCase(),
        ],
      }),
      // By visitor, like the contact form
      rateLimit({ max: 30, getKeys: (req) => [req.ip] }),
    ],
  },
];
