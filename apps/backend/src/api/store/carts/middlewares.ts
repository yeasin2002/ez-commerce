import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const AddPersonalisedItemSchema = z.object({
  variant_id: z.string().min(1),
  quantity: z.number().int().min(1),
  // The product's own limits are checked in the workflow
  name: z.string().max(200).optional(),
  number: z.string().max(20).optional(),
});

export type AddPersonalisedItemSchema = z.infer<typeof AddPersonalisedItemSchema>;

export const cartStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/carts/:id/personalised-items",
    method: "POST",
    middlewares: [validateAndTransformBody(AddPersonalisedItemSchema)],
  },
];
