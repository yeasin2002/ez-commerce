import {
  MiddlewareRoute,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

const status = z.enum(["new", "resolved"]);

export const AdminListContactMessagesSchema = z.object({
  status: status.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type AdminListContactMessagesSchema = z.infer<typeof AdminListContactMessagesSchema>;

export const UpdateContactMessageSchema = z.object({ status });

export type UpdateContactMessageSchema = z.infer<typeof UpdateContactMessageSchema>;

export const contactMessageAdminMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/contact-messages",
    method: "GET",
    middlewares: [validateAndTransformQuery(AdminListContactMessagesSchema, { isList: true })],
  },
  {
    matcher: "/admin/contact-messages/:id",
    method: "POST",
    middlewares: [validateAndTransformBody(UpdateContactMessageSchema)],
  },
];
