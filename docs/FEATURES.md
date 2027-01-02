# Features Reference

Developer reference for the features built across `apps/backend` (Medusa 2.25.8) and `apps/storefront` (Next.js 16.4.6).

> **Untested external integrations**
>
> Nothing in this repository has yet been tested against the real SMTP, Google, SSLCommerz, Steadfast, or Sentry services. The Docker images and the GitHub Actions CI workflow have not been run yet. Tests in `apps/backend/integration-tests/` use local fake servers (`fake-smtp.ts`, `fake-google.ts`, `fake-sslcommerz.ts`, `fake-steadfast.ts`).

---

## 1. Emails and order notifications

- **What it does:** Sends transactional HTML/text emails via Nodemailer for `order.placed` (customer + store), `order.canceled`, `order.return_requested` (store + customer unless `no_notification`), `shipment.created`, `delivery.created`, `contact.message_created` (store), `auth.password_reset` (customer + admin), and `auth.verification_requested`. Uses `store_details.support_email` from Store content when saved, falling back to `STORE_NOTIFICATION_EMAIL` for store notifications. Uses locking and idempotency keys per event/template to avoid duplicate sends. A scheduled job (`retry-emails`, every 30 minutes) marks emails stuck by a crash as failed and retries retryable events (all except password reset and verification code) from the last 24 hours. Exposes `GET /store/email-status` so the storefront only promises an email when SMTP is enabled.
- **Where the code is:**
  - `apps/backend/src/modules/smtp/service.ts` and `index.ts`
  - `apps/backend/src/emails/build.ts`, `send.ts`, `layout.ts`, `links.ts`
  - `apps/backend/src/subscribers/emails.ts`
  - `apps/backend/src/jobs/retry-emails.ts`
  - `apps/backend/src/workflows/send-emails.ts`, `fail-stuck-emails.ts`
  - `apps/backend/src/api/store/email-status/route.ts`
- **Environment variables:** `SMTP_HOST` (switches it on), `SMTP_PORT` (default `587`), `SMTP_SECURE` (`true` for 465), `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` (required with `SMTP_HOST`), `STOREFRONT_URL` (required with `SMTP_HOST`), `BACKEND_PUBLIC_URL` (admin reset link), `STORE_NOTIFICATION_EMAIL` (fallback store recipient).
- **When not set:** Without `SMTP_HOST`, Medusa's local notification provider handles the `email` channel and no email is sent. In non-production (`NODE_ENV !== "production"`), `subscribers/emails.ts` prints password reset links and verification codes to the terminal. `GET /store/email-status` returns `{ enabled: false }`.
- **Tests:** Run `pnpm test:integration:http` in `apps/backend` (specifically `apps/backend/integration-tests/http/email.spec.ts` using `apps/backend/integration-tests/fake-smtp.ts`).

---

## 2. Sessions, Google and Facebook login

- **What it does:**
  - **Session invalidation:** `rejectOldTokens` checks cookie sessions and bearer JWTs on `/store`, `/admin`, `/auth`, and `/rbac` and rejects any token issued before the last password update on the linked `emailpass` auth identity (including Google logins linked to the same customer). `POST /store/customers/me/password` changes the password and returns a fresh JWT so the caller stays signed in. `deleted-customer-logins` cleans up auth identities when a customer is deleted (`customer.deleted`).
  - **Google OAuth login:** Connects a Google auth identity to an existing customer with the same email address (or creates a new customer). If the existing password account was never email-verified, the workflow removes the unverified password and clears stranger-entered profile/address details (keeping orders). Hidden inside the Capacitor native app because Google blocks sign-in in WebViews.
  - **Facebook login:** Medusa has no Facebook provider, so `modules/facebook_auth` adds one. Facebook doesn't say whether it confirmed an email address, so a first Facebook login only creates a new customer. If the address already has an account, the customer must log in the way they did before. Not tested yet.
- **Where the code is:**
  - `apps/backend/src/utils/password-session.ts`
  - `apps/backend/src/api/auth/middlewares.ts`
  - `apps/backend/src/api/store/customers/me/password/route.ts` and `middlewares.ts`
  - `apps/backend/src/workflows/change-customer-password.ts`, `connect-google-customer.ts`, `remove-customer-logins.ts`
  - `apps/backend/src/api/store/customers/google/route.ts`
  - `apps/backend/src/subscribers/deleted-customer-logins.ts`
  - `apps/backend/src/modules/facebook_auth/service.ts`, `apps/backend/src/workflows/connect-facebook-customer.ts`, `apps/backend/src/api/store/customers/facebook/route.ts`
  - `apps/storefront/src/feature/auth/social-auth.tsx` (both buttons), `social-callback.tsx`
  - `apps/storefront/src/app/[countryCode]/(auth)/login/google/page.tsx` and `login/facebook/page.tsx`
  - `apps/storefront/src/lib/data/customer.ts`
- **Environment variables:** Backend: `GOOGLE_CLIENT_ID` (switches on Google auth provider), `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, and the same three with `FACEBOOK_`. Storefront: `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED` and `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` (`"true"` shows the button on web).
- **When not set:** Without `GOOGLE_CLIENT_ID` and `FACEBOOK_CLIENT_ID`, only `emailpass` auth is registered. A button is hidden in the native app, and in a production build unless its `NEXT_PUBLIC_..._LOGIN_ENABLED` is `true`. `pnpm dev` always shows both; without keys they answer that the sign-in isn't available. Session invalidation after password changes is always active.
- **Tests:** Backend: `apps/backend/integration-tests/http/sessions.spec.ts` and `google-login.spec.ts` (uses `fake-google.ts`) via `pnpm test:integration:http` in `apps/backend`. Storefront E2E: `apps/storefront/e2e/auth.spec.ts`, `forgot-password.spec.ts`, `platform.spec.ts` via `pnpm test:e2e` in `apps/storefront` (needs backend and storefront running).

---

## 3. Rate limits

- **What it does:** Sliding-window (15-minute) attempt limiter with `resetOnSuccess` support, using hashed keys (`sha256`). Uses Redis locking/caching when `REDIS_URL` is set so multiple backend instances share counts; falls back to in-memory counts on error (with a 3s timeout) or when Redis is absent. Applied to:
  - Customer password login & change: 10/15m by email/identity (`resetOnSuccess`)
  - Staff password login: 10/15m by `ip + email`, then 100/15m by email (`resetOnSuccess`)
  - Password reset / verification emails: 5/15m by email (separate limiters for customers and staff)
  - Contact form: 5/15m by email, 30/15m by visitor IP
  - Order lookup: 10/15m by email/phone (`resetOnSuccess`), 100/15m by order number
  - Online payment start: 20/15m by cart ID; confirm polling: 60/15m by `tran_id`; SSLCommerz IPN: 60/15m by `tran_id`
- **Where the code is:**
  - `apps/backend/src/utils/rate-limit.ts`
  - `apps/backend/src/api/auth/middlewares.ts`
  - `apps/backend/src/api/store/contact/middlewares.ts`
  - `apps/backend/src/api/store/order-lookup/middlewares.ts`
  - `apps/backend/src/api/store/online-payments/middlewares.ts`
  - `apps/backend/src/api/hooks-sslcommerz/middlewares.ts`
- **Environment variables:** `REDIS_URL` (optional; enables shared Redis-backed limiting and Medusa Redis event bus, workflow engine, locking, and caching).
- **When not set:** Counts are kept in process memory (single server only; resets on restart).
- **Tests:** `apps/backend/integration-tests/http/redis.spec.ts` (and route specs `orders.spec.ts`, `sessions.spec.ts`, `social.spec.ts`, `online-payment.spec.ts`) via `pnpm test:integration:http` in `apps/backend`.

---

## 4. Track order, cancel and returns

- **What it does:**
  - **Track order (`POST /store/order-lookup`):** Guests and customers look up an order by order number (`display_id`) plus email or normalized BD phone number. Returns a scrubbed public order summary without name, email, phone, address, or internal order ID. Returns the same 404 error whether the order is missing or the contact does not match.
  - **Self-service cancel (`POST /store/customers/me/orders/:id/cancel`):** Signed-in customers can cancel `pending`, unpacked/unshipped orders that have no Steadfast consignment (including unfinished booking attempts) and undoable payments. Saves `cancellation_reason` and, if an online payment was captured and not refunded automatically, `refund_due` in order metadata.
  - **Self-service return (`POST /store/customers/me/orders/:id/returns`):** Signed-in customers can request returns within 30 days of delivery (`RETURN_WINDOW_DAYS = 30`) for delivered, unreturned items. Blocks Medusa's open `POST /store/returns` endpoint.
  - **Order privacy:** `protectOrder` / `protectTransferResponse` hide other accounts' orders and mask guest order addresses (`phone`, `address_1`, `address_2`). `GET /store/customers/me/orders/:id/self-service` returns allowed actions and refusal reasons.
- **Where the code is:**
  - `apps/backend/src/utils/order-self-service.ts`
  - `apps/backend/src/api/store/order-lookup/route.ts` and `middlewares.ts`
  - `apps/backend/src/api/store/customers/me/orders/[id]/cancel/route.ts`, `returns/route.ts`, `self-service/route.ts`
  - `apps/backend/src/api/store/customers/me/orders/middlewares.ts`
  - `apps/backend/src/api/store/orders/middlewares.ts`
  - `apps/backend/src/workflows/cancel-customer-order.ts`, `request-customer-return.ts`
  - `apps/storefront/src/app/[countryCode]/(main)/track-order/page.tsx`
  - `apps/storefront/src/app/[countryCode]/(main)/account/orders/details/[id]/page.tsx`
  - `apps/storefront/src/lib/data/orders.ts`
- **Environment variables:** None (always on).
- **When not set:** N/A.
- **Tests:** Unit: `apps/backend/src/utils/__tests__/order-self-service.unit.spec.ts` (`pnpm test:unit`). HTTP: `apps/backend/integration-tests/http/orders.spec.ts` (`pnpm test:integration:http`). Storefront E2E: `apps/storefront/e2e/orders.spec.ts` (`pnpm test:e2e`).

---

## 5. Store content and policy pages

- **What it does:** Lets the admin edit 8 sections (`store_details`, `hero`, `value_props`, `feature_banner`, `editorial_tiles`, `marquee`, `instagram`, `faq`) validated by Zod schemas shared between backend API and admin UI, saved individually or reset to defaults. The storefront caches `/store/store-content` for 60 seconds and falls back to its local defaults copy if the backend cannot be reached. Policy/info pages live under `(main)/`: `/about`, `/shipping-policy`, `/return-policy`, `/terms-and-conditions`, and `/privacy-policy`.
- **Where the code is:**
  - `apps/backend/src/modules/store_content/` (`models/store-content.ts`, `service.ts`, `index.ts`)
  - `apps/backend/src/utils/store-content.ts`
  - `apps/backend/src/workflows/save-store-content.ts`, `reset-store-content.ts`
  - `apps/backend/src/api/admin/store-content/route.ts`, `[section]/route.ts`, `middlewares.ts`
  - `apps/backend/src/api/store/store-content/route.ts`
  - `apps/backend/src/admin/routes/store-content/page.tsx`, `components/store-content-section.tsx`, `lib/store-content-form.ts`
  - `apps/storefront/src/config/store-content.ts`, `apps/storefront/src/lib/data/store-content.ts`
  - `apps/storefront/src/feature/info/InfoPage.tsx`
  - `apps/storefront/src/app/[countryCode]/(main)/about/page.tsx`, `shipping-policy/page.tsx`, `return-policy/page.tsx`, `terms-and-conditions/page.tsx`, `privacy-policy/page.tsx`
- **Environment variables:** None (always on). Uploaded images use the configured `S3_*` storage.
- **When not set:** N/A (storefront uses `STORE_CONTENT_DEFAULTS` when no section has been saved or the backend is unreachable).
- **Tests:** Unit: `apps/backend/src/utils/__tests__/store-content.unit.spec.ts` (checks backend and storefront defaults match) via `pnpm test:unit`. Module: `apps/backend/src/modules/store_content/__tests__/store-content.spec.ts` (`pnpm test:integration:modules`). HTTP: `apps/backend/integration-tests/http/content.spec.ts` (`pnpm test:integration:http`). Storefront E2E: `apps/storefront/e2e/content.spec.ts` and `pages.spec.ts` (`pnpm test:e2e`).

---

## 6. Contact messages

- **What it does:** Saves contact form submissions (`POST /store/contact`, with a hidden `website` honeypot field for bots) into the `contact_message` table, emits `contact.message_created` (triggering store email notification when SMTP is enabled), and lists messages in the admin under **Messages** with New/Resolved filtering and `mailto:` reply links.
- **Where the code is:**
  - `apps/backend/src/modules/contact/` (`models/contact-message.ts`, `service.ts`, `index.ts`)
  - `apps/backend/src/workflows/create-contact-message.ts`, `update-contact-message.ts`
  - `apps/backend/src/api/store/contact/route.ts` and `middlewares.ts`
  - `apps/backend/src/api/admin/contact-messages/route.ts`, `[id]/route.ts`, `middlewares.ts`
  - `apps/backend/src/admin/routes/messages/page.tsx`
  - `apps/storefront/src/app/[countryCode]/(main)/contact/page.tsx`
- **Environment variables:** None for saving and viewing in admin; SMTP vars control email notifications.
- **When not set:** Without SMTP, messages are still saved and visible under **Messages** in the admin; no email alert is sent.
- **Tests:** Module: `apps/backend/src/modules/contact/__tests__/contact.spec.ts` (`pnpm test:integration:modules`). HTTP: `apps/backend/integration-tests/http/content.spec.ts` (`pnpm test:integration:http`). Storefront E2E: `apps/storefront/e2e/content.spec.ts` (`pnpm test:e2e`).

---

## 7. Reviews and wishlist

- **What it does:**
  - **Reviews:** Verified-purchase product reviews (one per customer per product; requires a delivered or completed order containing the product). Ratings 1–5 enforced by DB check constraint. New and edited reviews start as `pending`; only `approved` reviews are returned publicly (without customer/order/review IDs). Admins approve, reject, or delete under **Reviews** (optimistic concurrency check on `updated_at`).
  - **Wishlist:** Stored in PostgreSQL for signed-in customers (`GET/POST /store/customers/me/wishlist`, `DELETE .../:product_id`). Guests store IDs in `localStorage`; on login, `useWishlist` syncs them into the account (up to 500 per request) and clears browser storage. `signOutWithWishlist` moves pending browser items first, then clears cache and `localStorage` so lists stay private.
- **Where the code is:**
  - `apps/backend/src/modules/review/` and `apps/backend/src/modules/wishlist/`
  - `apps/backend/src/utils/review-access.ts`
  - `apps/backend/src/workflows/create-review.ts`, `update-review.ts`, `delete-review.ts`, `add-wishlist-items.ts`, `remove-wishlist-item.ts`
  - `apps/backend/src/api/store/reviews/` (`route.ts`, `me/route.ts`, `ratings/route.ts`, `[id]/route.ts`, `helpers.ts`, `middlewares.ts`)
  - `apps/backend/src/api/admin/reviews/` (`route.ts`, `[id]/route.ts`, `middlewares.ts`)
  - `apps/backend/src/api/store/customers/me/wishlist/` (`route.ts`, `[product_id]/route.ts`, `helpers.ts`, `middlewares.ts`)
  - `apps/backend/src/admin/routes/reviews/page.tsx`
  - `apps/storefront/src/lib/hooks/use-wishlist.ts`, `apps/storefront/src/lib/data/wishlist.ts`
  - `apps/storefront/src/lib/data/reviews.ts`, `apps/storefront/src/lib/api/reviews.ts`
- **Environment variables:** None (always on).
- **When not set:** N/A.
- **Tests:** Modules: `apps/backend/src/modules/review/__tests__/review.spec.ts` and `wishlist/__tests__/wishlist.spec.ts` (`pnpm test:integration:modules`). HTTP: `apps/backend/integration-tests/http/social.spec.ts` (`pnpm test:integration:http`). Storefront E2E: `apps/storefront/e2e/social.spec.ts` (`pnpm test:e2e`).

---

## 8. Best sellers

- **What it does:** Hourly cron job (`update-sold-counts`, schedule `0 * * * *`) sums `order_item.quantity` from current versions of non-cancelled, non-draft orders and updates `product.metadata.sold_count` for changed products. The storefront maps `soldCount` from `metadata.sold_count` and sorts by it for the "Best Selling" option in `ShopToolbar`.
- **Where the code is:**
  - `apps/backend/src/jobs/update-sold-counts.ts`
  - `apps/backend/src/workflows/update-sold-counts.ts`
  - `apps/storefront/src/lib/util/map-product.ts`
  - `apps/storefront/src/feature/shop/ShopToolbar.tsx`
- **Environment variables:** None (always on).
- **When not set:** N/A.
- **Tests:** Backend: `apps/backend/integration-tests/http/orders.spec.ts` (tests counting non-cancelled, non-draft orders and updating only changed products) via `pnpm test:integration:http` in `apps/backend`. Storefront E2E: `apps/storefront/e2e/util.spec.ts` via `pnpm test:e2e` in `apps/storefront`.

---

## 9. SEO

- **What it does:** Root metadata with `metadataBase`, title template, and default relative canonical (`./`). Per-page `generateMetadata` on product, category, and collection pages (product pages canonicalize to the product handle and include `openGraph.images`). JSON-LD structured data for `BreadcrumbList` and `Product` (including `Offer` stock/price and `AggregateRating` from approved reviews). Dynamic `sitemap.xml` (`force-dynamic`, scoped to `bd`) listing core pages, policy pages, categories, collections, and products. `robots.ts` allows crawling and links `sitemap.xml`; private pages such as payment return set `robots: { index: false }`.
- **Where the code is:**
  - `apps/storefront/src/app/layout.tsx`
  - `apps/storefront/src/config/site.ts`
  - `apps/storefront/src/app/robots.ts`, `apps/storefront/src/app/sitemap.ts`
  - `apps/storefront/src/lib/util/json-ld.ts`, `apps/storefront/src/components/shared/json-ld.tsx`
  - `apps/storefront/src/app/[countryCode]/(main)/shop/[id]/page.tsx`
  - `apps/storefront/src/app/[countryCode]/(main)/categories/[handle]/page.tsx`
  - `apps/storefront/src/app/[countryCode]/(main)/collections/[handle]/page.tsx`
  - `apps/storefront/src/app/[countryCode]/(checkout)/checkout/payment/[id]/page.tsx`
- **Environment variables:** `NEXT_PUBLIC_BASE_URL` (defaults to `http://localhost:8000`).
- **When not set:** Canonical URLs, sitemap URLs, and JSON-LD links use `http://localhost:8000`.
- **Tests:** Storefront E2E: `apps/storefront/e2e/seo.spec.ts` via `pnpm test:e2e` in `apps/storefront`.

---

## 10. Category and collection pages

- **What it does:** Dynamic App Router pages for `/[countryCode]/categories/[handle]` and `/[countryCode]/collections/[handle]` sharing the `ShopListing` component, with metadata generation and `not-found.tsx` fallbacks.
- **Where the code is:**
  - `apps/storefront/src/app/[countryCode]/(main)/categories/[handle]/page.tsx` and `not-found.tsx`
  - `apps/storefront/src/app/[countryCode]/(main)/collections/[handle]/page.tsx` and `not-found.tsx`
  - `apps/storefront/src/feature/shop/ShopListing.tsx`, `Breadcrumbs.tsx`, `ShopNotFound.tsx`
  - `apps/storefront/src/lib/data/categories.ts`, `collections.ts`
- **Environment variables:** None beyond the required storefront Medusa variables.
- **When not set:** N/A.
- **Tests:** Storefront E2E: `apps/storefront/e2e/shop.spec.ts` and `seo.spec.ts` via `pnpm test:e2e` in `apps/storefront`.

---

## 11. SSLCommerz online payment

- **What it does:** Medusa payment provider (`pp_sslcommerz_sslcommerz`) and `online_payment` tracking module for BDT orders between BDT 10 and BDT 500,000. Opens a hosted SSLCommerz v4 payment page (`POST /store/carts/:id/online-payment`), tracks each attempt independently of Medusa's cart payment session, asks the customer to confirm with **Pay again** when an earlier payment for the same cart arrived but goes back, and verifies payment strictly with SSLCommerz's validator API (never trusting browser hints). The IPN route (`POST /hooks/sslcommerz/ipn`), return route (`/hooks/sslcommerz/return/:country_code/:result/:tran_id`), storefront confirm route (`POST /store/online-payments/:tran_id/confirm`), and 10-minute cron job (`confirm-online-payments`) all run `confirmOnlinePaymentWorkflow` idempotently under a per-cart lock. Paid orders that fail to complete (up to 6 scheduled tries, or immediately on permanent error/cart change) move to `needs_refund` and notify staff. Risky payments (`risk_level !== "0"`) are authorized ("Held for review") until captured or cancelled. Refunds generate deterministic 30-char IDs; `order.canceled` subscriber checks whether SSLCommerz actually refunded. **Note:** SSLCommerz's response to a repeated refund ID is not documented, and this integration has not been tested against real SSLCommerz yet.
- **Where the code is:**
  - `apps/backend/src/modules/sslcommerz/` (`client.ts`, `service.ts`, `transaction-id.ts`, `index.ts`)
  - `apps/backend/src/modules/online_payment/` (`models/online-payment.ts`, `service.ts`, `index.ts`)
  - `apps/backend/src/workflows/start-online-payment.ts`, `confirm-online-payment.ts`, `refund-online-payment.ts`
  - `apps/backend/src/subscribers/canceled-order-payment.ts`
  - `apps/backend/src/jobs/confirm-online-payments.ts`
  - `apps/backend/src/scripts/enable-online-payment.ts` (`pnpm payments:enable`)
  - `apps/backend/src/api/store/carts/[id]/online-payment/route.ts`
  - `apps/backend/src/api/store/online-payments/[tran_id]/confirm/route.ts` and `middlewares.ts`
  - `apps/backend/src/api/hooks/sslcommerz/ipn/route.ts`, `return/[country_code]/[result]/[tran_id]/route.ts`, `hooks-sslcommerz/middlewares.ts`
  - `apps/backend/src/api/admin/online-payments/route.ts`, `[id]/refund/route.ts`, `middlewares.ts`
  - `apps/backend/src/admin/routes/online-payments/page.tsx`, `lib/online-payment.ts`, `widgets/order-online-payment.tsx`
  - `apps/storefront/src/app/[countryCode]/(checkout)/checkout/payment/[id]/page.tsx`
- **Environment variables:** `SSLCOMMERZ_STORE_ID` (switches it on), `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX` (must be `"true"` or `"false"` in production; defaults to sandbox when not `"false"` outside production), `STOREFRONT_URL`, `BACKEND_PUBLIC_URL`. (`SSLCOMMERZ_BASE_URL` is for fake gateways in tests and is ignored in production.)
- **When not set:** Without `SSLCOMMERZ_STORE_ID`, the payment provider is not registered and customers can only pay with Cash on Delivery. The admin **Online payments** page shows "Online payment is not set up."
- **Tests:** Backend: `apps/backend/integration-tests/http/online-payment.spec.ts` (uses `fake-sslcommerz.ts`) via `pnpm test:integration:http`. Storefront E2E: `apps/storefront/e2e/online-payment.spec.ts` via `pnpm test:e2e`.

---

## 12. Steadfast courier

- **What it does:** Books one parcel per BDT Bangladesh order from the admin **Steadfast** order widget (`POST /admin/orders/:id/courier`), saves the consignment before calling Steadfast so retries cannot silently double-book, fulfills/ships the order with the tracking code (`https://steadfast.com.bd/tracking`), and supports manual status refresh (`POST /admin/orders/:id/courier/refresh`) and webhook updates (`POST /hooks/steadfast` protected by `Authorization: Bearer <STEADFAST_WEBHOOK_TOKEN>`). Final statuses (`delivered`, `partial_delivered`, `cancelled`) are protected against late out-of-order webhook downgrades. Supports entering an existing consignment/tracking code if a previous attempt timed out. **Note:** Built from unofficial documentation and not yet tested against the real Steadfast API.
- **Where the code is:**
  - `apps/backend/src/modules/steadfast/` (`client.ts`, `service.ts`, `models/consignment.ts`, `index.ts`)
  - `apps/backend/src/workflows/send-to-steadfast.ts`, `update-steadfast-status.ts`
  - `apps/backend/src/api/admin/orders/[id]/courier/route.ts`, `refresh/route.ts`, `courier/middlewares.ts`
  - `apps/backend/src/api/hooks/steadfast/route.ts`, `hooks-steadfast/middlewares.ts`
  - `apps/backend/src/admin/widgets/order-steadfast.tsx`
- **Environment variables:** `STEADFAST_API_KEY` (switches it on), `STEADFAST_SECRET_KEY`, `STEADFAST_WEBHOOK_TOKEN` (required to accept webhook updates at `<BACKEND_PUBLIC_URL>/hooks/steadfast`). (`STEADFAST_BASE_URL` is for fake gateways in tests and is ignored in production.)
- **When not set:** Without `STEADFAST_API_KEY`, the Steadfast widget stays hidden on order pages and courier routes refuse calls. Without `STEADFAST_WEBHOOK_TOKEN`, `/hooks/steadfast` always responds `401`.
- **Tests:** Backend: `apps/backend/integration-tests/http/steadfast.spec.ts` (uses `fake-steadfast.ts`) via `pnpm test:integration:http` in `apps/backend`.

---

## 13. Sentry and security headers

- **What it does:**
  - **Sentry:** Optional error reporting in both backend (`@sentry/node`, reporting 5xx errors through `reportingErrorHandler`) and storefront (`@sentry/nextjs`, server and client instrumentation). Configures `NO_PERSONAL_DATA` and scrubs query strings, email addresses, JWT-like tokens, and phone numbers before sending.
  - **Security headers:** Storefront sends `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (`strict-origin` on `/:path*/forgot-password`), `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'`.
- **Where the code is:**
  - `apps/backend/instrumentation.ts`, `src/utils/error-monitoring.ts`, `src/utils/scrub-report.ts`
  - `apps/backend/src/api/middlewares.ts`
  - `apps/storefront/src/instrumentation.ts`, `src/instrumentation-client.ts`
  - `apps/storefront/src/lib/util/error-monitoring.ts`, `src/lib/util/scrub-report.ts`
  - `apps/storefront/next.config.ts`
- **Environment variables:** Backend: `SENTRY_DSN`. Storefront: `NEXT_PUBLIC_SENTRY_DSN`.
- **When not set:** Nothing is loaded or sent to Sentry on either side. Security headers are always sent by the storefront.
- **Tests:** Unit: `apps/backend/src/utils/__tests__/error-monitoring.unit.spec.ts` via `pnpm test:unit` in `apps/backend`.

---

## 14. Production start-up checks

- **What it does:** Runs when `medusa-config.ts` loads. If `NODE_ENV === "production"`, stops startup unless `JWT_SECRET` and `COOKIE_SECRET` are non-empty and not `"supersecret"`, `STOREFRONT_URL` and `BACKEND_PUBLIC_URL` are public `https://` URLs (not localhost/loopback), and (when `SSLCOMMERZ_STORE_ID` is set) `SSLCOMMERZ_SANDBOX` is explicitly `"true"` or `"false"`. Also, `apps/storefront/check-env-variables.ts` exits early if `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` or `NEXT_PUBLIC_MEDUSA_BACKEND_URL` is missing.
- **Where the code is:**
  - `apps/backend/src/utils/check-production-settings.ts`
  - `apps/backend/medusa-config.ts`
  - `apps/storefront/check-env-variables.ts`
  - `apps/storefront/next.config.ts`
- **Environment variables:** `NODE_ENV`, `JWT_SECRET`, `COOKIE_SECRET`, `STOREFRONT_URL`, `BACKEND_PUBLIC_URL`, `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_SANDBOX`, `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `NEXT_PUBLIC_MEDUSA_BACKEND_URL`.
- **When not set:** Outside `NODE_ENV=production`, backend production checks are skipped. In production, missing/invalid values abort startup. Storefront always checks its two required `NEXT_PUBLIC_` variables.
- **Tests:** Unit: `apps/backend/src/utils/__tests__/check-production-settings.unit.spec.ts` via `pnpm test:unit` in `apps/backend`.

---

## 15. Docker deployment

- **What it does:** Single-server Docker Compose setup running PostgreSQL 15, Redis 7, a one-shot `migrate` service, the Medusa backend, the Next.js standalone storefront (`BUILD_STANDALONE=true`), and Caddy (automatic HTTPS and single trusted proxy), plus `backup.sh` and `restore.sh` scripts. **Note:** The Docker images have not been built or run yet.
- **Where the code is:**
  - `deploy/docker-compose.production.yml`, `deploy/Caddyfile`, `deploy/backup.sh`, `deploy/restore.sh`, `deploy/.env.template`
  - `apps/backend/Dockerfile`
  - `apps/storefront/Dockerfile`
- **Full setup, updates, managed database SSL modes, backups, and CDN proxy rules:** See [deploy/README.md](../deploy/README.md).
- **Tests:** Database SSL helper test: `apps/backend/src/utils/__tests__/deploy-database.unit.spec.ts` via `pnpm test:unit` in `apps/backend`.

---

## 16. CI

- **What it does:** GitHub Actions workflow triggered on pull requests and pushes to `main`. Runs three jobs on `ubuntu-latest` with Node 22:
  - `storefront`: frozen-lockfile install, copy `.env.template` to `.env`, `pnpm lint`, `next typegen && tsc --noEmit`, `pnpm build` (with placeholder `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`).
  - `backend`: PostgreSQL 15 (`5433:5432`) and Redis 7 (`6379:6379`) services, frozen-lockfile install, copy `.env.template` to `.env`, `pnpm lint`, `pnpm build --no-lint`, `tsc --noEmit`, `pnpm test` (with `TEST_REDIS_URL`).
  - `audit`: informational `pnpm audit --prod` (`continue-on-error: true`).
  - **Note:** This workflow has not been run yet.
- **Where the code is:** `.github/workflows/ci.yml`
- **Environment variables:** Uses `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` (placeholder), `NEXT_TELEMETRY_DISABLED=1`, and `TEST_REDIS_URL=redis://localhost:6379` inside the workflow file.
- **When not set:** N/A (workflow defines its own values).
- **Tests:** Replicate locally with `pnpm lint`, `pnpm build`, and `pnpm test` (backend unit/module/HTTP tests) as configured in `.github/workflows/ci.yml`.

---

## 17. Shop filters, sorting and categories

- **What it does:** Filters for brand, colour and minimum rating next to the older ones, saved in the address (`brand`, `color`, `rating`). "Biggest discount" sorting (`?sort=discount`). Sub-categories in the menu, the filter and the parent's page; a parent also shows the products below it.
- **Staff:** Brand is the product's **Type** (Settings > Product Types). Colour is a product option named "Color" or "Colour". A filter without values is hidden.
- **Where the code is:** `apps/storefront/src/feature/shop/use-shop-products.ts`, `ShopSidebar.tsx`, `ShopContent.tsx`, `feature/home/CategoryMenu.tsx`, `lib/util/category-tree.ts`
- **Good to know:** The browser loads every matching product and filters there. With many thousands of products this should move to the server.
- **Tests:** `catalog.spec.ts`

---

## 18. Search suggestions, recently viewed and offers

- **Search suggestions:** `utils/search-titles.ts`, `feature/home/HeaderSearch.tsx`. Spelling mistakes count only when nothing matches exactly. Reads all titles on each request. Tests: `search-suggestions.spec.ts`
- **Recently viewed:** the last 12 products, saved on the device only. `lib/hooks/use-recently-viewed.ts`, `feature/shop/RecentlyViewed.tsx`
- **Offers:** explains active automatic promotions on the product page and in the cart. Left out because a short text could be wrong: customer rules, spending budgets, budgets for each customer, "buy X, get a different Y", and rules for certain delivery options. `utils/explain-offer.ts`, `feature/shop/Offers.tsx`. Tests: `offers.spec.ts`
- **Homepage best sellers:** uses `sold_count`, or the `best-sellers` collection until 4 products have sold. `lib/data/best-sellers.ts`. Tests: `best-sellers.spec.ts`
- **Promo codes:** typed in the cart or the checkout summary, `feature/checkout/PromoCode.tsx`, `applyPromotion` in `lib/data/cart.ts`. Medusa silently drops a code that gives no discount yet, for example a delivery code before a delivery method is chosen, so the shop checks the answer and says why.

---

## 19. Size guides, Buy Now, invoice and Buy again

- **Size guides:** staff write them under **Size guides** and link them to categories or one product. Saved in `store_content`. `utils/size-guides.ts`, `feature/shop/size-guide.tsx`. Tests: `size-guides.spec.ts`
- **Buy Now:** Add to Cart's checks, then checkout. `feature/shop/single-product-Info.tsx`
- **Invoice:** a page to print or save as PDF, `/account/orders/details/[id]/invoice`. No VAT lines.
- **Buy again:** `buyAgain` in `lib/data/cart.ts`. Uses today's prices and says what was skipped.

---

## 20. Personalisation (name and number printing)

- **What it does:** Staff switch it on for a product, with a price for each currency and a name length. The buyer's text is shown in the cart, checkout, orders, order emails and admin order page.
- **Price:** the server calculates it again on every cart change. Percentage promotions also lower the printing price. Medusa's normal cart routes can't add or change it.
- **Switched off while in a cart:** checkout is refused, unless an online payment has already started.
- **Where the code is:** `utils/personalisation.ts`, `workflows/steps/personalised-lines.ts`, `workflows/hooks/personalisation.ts`, `feature/shop/personalisation-fields.tsx`
- **Tests:** `personalisation.spec.ts`

---

## 21. Notify me, cart reminders and newsletters

- **Shared:** `emails/outbox.ts` lets one server claim each email, with three tries. An email that the mail server doesn't confirm isn't sent again, because it may have arrived. `emails/link-token.ts` makes the secret links. All three need `SMTP_HOST`.
- **Notify me:** one email when a sold-out option is back. `modules/stock_alert`, job `send-stock-alerts`, `feature/shop/notify-me.tsx`. Hidden without SMTP.
- **Cart reminders:** one for each cart, and at most one a week for each person. `modules/cart_reminder`, job `send-cart-reminders`, page `/restore-cart`. The link adds products to the visitor's own cart.
- **Newsletters:** written, tested and sent in the admin's News Letter page, about 50 a minute. Job `send-newsletters`, page `/unsubscribe`.
- **Environment variables:** `CART_REMINDER_HOURS` (default 4, `0` switches reminders off).
- **Good to know:** changing `JWT_SECRET` breaks links in emails that were already sent.
- **Tests:** `stock-alerts.spec.ts`, `cart-reminders.spec.ts`, `send-newsletter.spec.ts`

---

## 22. Loyalty points and referrals

- **What it does:** Customers with an account earn points on delivered orders and swap them for a one-time voucher. Inviting a friend gives both people points. Off by default, and only in BDT.
- **Points:** `loyalty_entry` is a list that only grows, and the balance is its sum. It can go below zero when an order is returned after its points were spent.
- **Earning:** `workflows/sync-order-points.ts` compares what an order should give now with what it gave before, so running it again is safe. It runs after each delivery, received return and cancellation, and the hourly job `sync-loyalty-points` repeats it for orders changed in the last 3 days. Each order keeps the rate it was first given.
- **Vouchers:** normal Medusa promotions, with a limit of one use and a rule for one customer. So prices and payments needed no new code.
- **Referrals:** a phone number from someone else's earlier order doesn't count as a new friend.
- **Settings:** saved in `store_content` under `loyalty`. Admin page **Loyalty**, and a box on each customer page.
- **Where the code is:** `modules/loyalty`, `utils/loyalty.ts`, `feature/rewards/`, page `/account/rewards`
- **Good to know:** Medusa's line `total` already leaves out returned items. Don't subtract them again.
- **Tests:** `loyalty.spec.ts`
