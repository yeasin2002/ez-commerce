import {
  MiddlewareRoute,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const AdminListNewslettersSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type AdminListNewslettersSchema = z.infer<typeof AdminListNewslettersSchema>;

export const SaveNewsletterSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20_000),
});

export type SaveNewsletterSchema = z.infer<typeof SaveNewsletterSchema>;

export const TestNewsletterSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
});

export type TestNewsletterSchema = z.infer<typeof TestNewsletterSchema>;

export const newsletterAdminMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/newsletters",
    method: "GET",
    middlewares: [validateAndTransformQuery(AdminListNewslettersSchema, { isList: true })],
  },
  {
    matcher: "/admin/newsletters",
    method: "POST",
    middlewares: [validateAndTransformBody(SaveNewsletterSchema)],
  },
  {
    matcher: "/admin/newsletters/:id",
    method: "POST",
    middlewares: [validateAndTransformBody(SaveNewsletterSchema)],
  },
  {
    matcher: "/admin/newsletters/:id/test",
    method: "POST",
    middlewares: [validateAndTransformBody(TestNewsletterSchema)],
  },
];
