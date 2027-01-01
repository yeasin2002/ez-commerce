import { MedusaRequest, MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { rateLimit } from "../../../utils/rate-limit";

export const CreateContactMessageSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  message: z.string().trim().min(10).max(5000),
  // Hidden in the form, so only bots fill it in
  website: z.string().max(500).optional(),
});

export type CreateContactMessageSchema = z.infer<typeof CreateContactMessageSchema>;

const limitByEmail = rateLimit({
  max: 5,
  getKeys: (req) => [(req as MedusaRequest<CreateContactMessageSchema>).validatedBody.email],
});

/**
 * The form posts from the browser, so this is the visitor. Medusa trusts one proxy: `req.ip` is the
 * address that proxy saw, whatever the visitor writes in X-Forwarded-For. Higher than the limit by
 * email, because mobile networks share one address between many people.
 */
const limitByVisitor = rateLimit({ max: 30, getKeys: (req) => [req.ip] });

export const contactStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/contact",
    method: "POST",
    middlewares: [validateAndTransformBody(CreateContactMessageSchema), limitByEmail, limitByVisitor],
  },
];
