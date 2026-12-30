import {
  MiddlewareRoute,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const AdminListReviewsSchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type AdminListReviewsSchema = z.infer<typeof AdminListReviewsSchema>;

export const ModerateReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  // The version the admin has read. The customer may have edited it since.
  updated_at: z.string().datetime(),
});

export type ModerateReviewSchema = z.infer<typeof ModerateReviewSchema>;

export const reviewAdminMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/reviews",
    method: "GET",
    middlewares: [validateAndTransformQuery(AdminListReviewsSchema, { isList: true })],
  },
  {
    matcher: "/admin/reviews/:id",
    method: "POST",
    middlewares: [validateAndTransformBody(ModerateReviewSchema)],
  },
];
