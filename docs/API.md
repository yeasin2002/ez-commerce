# Our API routes

Only the routes we added. Everything else is standard Medusa: see the [Store API](https://docs.medusajs.com/api/store) and [Admin API](https://docs.medusajs.com/api/admin).

The code of each route is in `apps/backend/src/api`, in a folder with the same path. The rules for its input are in the nearest `middlewares.ts`.

- `/store/*` needs the `x-publishable-api-key` header. The `sdk` adds it.
- `/store/customers/me/*` needs a logged-in customer.
- `/admin/*` needs a logged-in admin.

## Store

| Method | Path | What it does |
|---|---|---|
| GET | `/store/store-content` | Store details and homepage content |
| GET | `/store/email-status` | Whether the store can send email |
| POST | `/store/contact` | Saves a contact message |
| POST | `/store/newsletter` | Saves a newsletter email |
| POST | `/store/unsubscribe` | Stops newsletters or cart reminders, with the token from an email |
| POST | `/store/stock-alerts` | Asks for one email when a sold-out option is back |
| POST | `/store/cart-reminders/restore` | Gives the products of a reminder link, to add to the visitor's own cart |
| GET | `/store/search-suggestions` | Up to 6 products while typing, also with small spelling mistakes |
| GET | `/store/offers` | Texts of active automatic promotions for products. Never codes |
| GET | `/store/best-sellers` | Product IDs by number sold |
| GET | `/store/size-guides` | The size guide of a product |
| GET | `/store/loyalty` | The rules of the points program |
| POST | `/store/carts/:id/personalised-items` | Adds a product with a printed name or number. The server sets the price |
| POST | `/store/order-lookup` | Finds an order by number and email or phone, without private details |
| GET, POST | `/store/reviews` | Lists approved reviews, or adds one |
| GET | `/store/reviews/me` | The customer's own review, and whether they can write one |
| GET | `/store/reviews/ratings` | Ratings of products |
| POST, DELETE | `/store/reviews/:id` | Changes or deletes the customer's own review |
| POST | `/store/carts/:id/online-payment` | Opens an SSLCommerz payment |
| POST | `/store/online-payments/:tran_id/confirm` | Checks a payment after the customer comes back |
| POST | `/store/customers/google` | Connects a Google login to a customer |
| POST | `/store/customers/facebook` | Creates a customer for a first Facebook login |

## Logged-in customer

| Method | Path | What it does |
|---|---|---|
| POST | `/store/customers/me/password` | Changes the password and ends other sessions |
| GET, POST | `/store/customers/me/wishlist` | Lists or adds wishlist products |
| DELETE | `/store/customers/me/wishlist/:product_id` | Removes a product |
| GET | `/store/customers/me/orders/:id/self-service` | What the customer can do with the order, and why not |
| POST | `/store/customers/me/orders/:id/cancel` | Cancels the order |
| POST | `/store/customers/me/orders/:id/returns` | Asks for a return |
| GET | `/store/customers/me/loyalty` | Points, history, vouchers and invite code |
| POST | `/store/customers/me/loyalty/vouchers` | Swaps points for a voucher |
| POST | `/store/customers/me/loyalty/referral` | Saves the invite code of a friend |

Medusa's own `POST /store/returns` is blocked on purpose. Use the route above.

## Admin

| Method | Path | What it does |
|---|---|---|
| GET | `/admin/contact-messages` | Lists messages |
| POST | `/admin/contact-messages/:id` | Marks a message as resolved or new |
| GET | `/admin/newsletter` | Lists newsletter emails |
| DELETE | `/admin/newsletter/:id` | Removes one |
| GET, POST | `/admin/newsletters` | Lists newsletters, or writes one |
| * | `/admin/newsletters/:id`, `/:id/test`, `/:id/send` | One newsletter: change it, send a test, send it to everyone |
| GET, POST | `/admin/size-guides` | Lists or saves the size guides |
| GET, POST | `/admin/loyalty` | Shows or saves the loyalty settings |
| GET, POST | `/admin/customers/:id/loyalty` | Shows or corrects the points of a customer |
| GET | `/admin/reviews` | Lists reviews |
| POST, DELETE | `/admin/reviews/:id` | Approves, rejects or deletes a review |
| GET | `/admin/store-content` | All store content |
| POST, DELETE | `/admin/store-content/:section` | Saves a section, or resets it |
| GET | `/admin/online-payments` | Lists online payments |
| POST | `/admin/online-payments/:id/refund` | Refunds a payment that has no order |
| GET, POST | `/admin/orders/:id/courier` | Shows the Steadfast parcel, or books one |
| POST | `/admin/orders/:id/courier/refresh` | Gets the latest parcel status |

## Called by other companies

These have no login. Each checks the caller in its own way.

| Method | Path | Called by | Check |
|---|---|---|---|
| POST | `/hooks/sslcommerz/ipn` | SSLCommerz | The payment is confirmed with SSLCommerz itself |
| GET, POST | `/hooks/sslcommerz/return/:country_code/:result/:tran_id` | The customer's browser after paying | Same as above |
| POST | `/hooks/steadfast` | Steadfast | `Authorization: Bearer <STEADFAST_WEBHOOK_TOKEN>` |

## Add a route

1. Put the logic in a workflow in `src/workflows`.
2. Create `src/api/<path>/route.ts`, which only calls the workflow.
3. Add a `middlewares.ts` beside it with a zod schema for the input, and join it in `src/api/middlewares.ts`.
4. If anyone can call it, add a limit with `src/utils/rate-limit.ts`.
5. Call it in the storefront from `src/lib/data`, using `sdk.client.fetch`.
6. Add it to this file.
