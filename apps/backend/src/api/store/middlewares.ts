import { allowFields, MiddlewareRoute } from "@medusajs/framework/http";

/**
 * Medusa drops every requested field that isn't on a store route's own list, without an error.
 * These are the extra fields the storefront reads. The entries must not have a `method`:
 * with one they run after Medusa has already dropped the fields.
 */
export const allowedFieldsStoreMiddlewares: MiddlewareRoute[] = [
  // Tells the checkout that a signed-in customer's session has ended
  { matcher: "/store/carts/:id", middlewares: [allowFields("customer.has_account")] },
  // Order count on the account page. "*orders" would load every order with its items and totals.
  {
    matcher: "/store/customers/me",
    middlewares: [allowFields("orders.id", "orders.is_draft_order")],
  },
  // Discount, cancellation date and tracking numbers on the order details page
  {
    matcher: "/store/orders",
    middlewares: [allowFields("discount_subtotal", "canceled_at", "fulfillments.labels")],
  },
];
