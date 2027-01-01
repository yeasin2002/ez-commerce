import {
  authenticate,
  MiddlewareRoute,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const ListReviewsSchema = z.object({
  product_id: z.string().min(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  offset: z.coerce.number().int().min(0).default(0),
});

export type ListReviewsSchema = z.infer<typeof ListReviewsSchema>;

export const OwnReviewSchema = z.object({ product_id: z.string().min(1) });

export type OwnReviewSchema = z.infer<typeof OwnReviewSchema>;

export const UpdateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z
    .string()
    .trim()
    .max(100)
    .nullish()
    .transform((title) => title || null),
  content: z.string().trim().min(1).max(2000),
});

export type UpdateReviewSchema = z.infer<typeof UpdateReviewSchema>;

export const CreateReviewSchema = UpdateReviewSchema.extend({ product_id: z.string().min(1) });

export type CreateReviewSchema = z.infer<typeof CreateReviewSchema>;

const requireCustomer = authenticate("customer", ["session", "bearer"]);

export const reviewStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/reviews",
    method: "GET",
    middlewares: [validateAndTransformQuery(ListReviewsSchema, { isList: true })],
  },
  {
    matcher: "/store/reviews/me",
    method: "GET",
    middlewares: [requireCustomer, validateAndTransformQuery(OwnReviewSchema, {})],
  },
  {
    matcher: "/store/reviews",
    method: "POST",
    middlewares: [requireCustomer, validateAndTransformBody(CreateReviewSchema)],
  },
  {
    matcher: "/store/reviews/:id",
    method: "POST",
    middlewares: [requireCustomer, validateAndTransformBody(UpdateReviewSchema)],
  },
  {
    matcher: "/store/reviews/:id",
    method: "DELETE",
    middlewares: [requireCustomer],
  },
];
