import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";

export const AddWishlistItemsSchema = z.object({
  product_ids: z.array(z.string().min(1)).min(1).max(500),
});

export type AddWishlistItemsSchema = z.infer<typeof AddWishlistItemsSchema>;

// Medusa already requires customer auth for /store/customers/me*
export const wishlistStoreMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/customers/me/wishlist",
    method: "POST",
    middlewares: [validateAndTransformBody(AddWishlistItemsSchema)],
  },
];
