# Project guide

Everything a developer or a new AI session needs to start working. Last checked against the code: 2 January 2027.

## 1. What this is

An online store for Bangladesh. It starts with jerseys but will sell many kinds of products, so don't write code or texts that only fit jerseys.

| Part | Folder | Built with | Address |
|---|---|---|---|
| Storefront | `apps/storefront` | Next.js 16.4, React 19, Tailwind 4 | `http://localhost:8000` |
| Backend and admin | `apps/backend` | Medusa 2.25.8, PostgreSQL 15, Redis 7 | `http://localhost:9000` (admin: `/app`) |
| Live hosting | `deploy` | Docker Compose, Caddy | – |
| Old reference | `apps/storefront-template` | – | **Don't change it or include it in checks** |

Main region: Bangladesh (`bd`, BDT). Page addresses start with the country: `/bd/...`.

## 2. Current state

- Everything in Part 1 of [TODO.md](TODO.md) is built.
- **Tested on 2 January 2027:** the backend API and unit tests passed on `main`, except `redis.spec.ts` and the module tests, which weren't run.
- **Never opened in a browser:** filters, sub-category menu, search suggestions, recently viewed, offers, size guides, Buy Now, invoice, Buy again, printing, Notify me, cart reminders, newsletters and their admin pages. The storefront has no unit tests, so its code only passed a type check and lint.
- **Never tried with the real service:** email (SMTP), Google, Facebook, SSLCommerz, Steadfast and Sentry. Tests use fake servers.
- **Never run:** the Docker images and the GitHub checks.
- SMS isn't built. The plan is in [SMS-GUIDE.md](SMS-GUIDE.md).

## 3. Run it

Needs Node 22.22 or newer, pnpm 11, and Docker or Podman.

```bash
pnpm install

# In apps/backend: start PostgreSQL (port 5433), Redis and MinIO
pnpm podman:up          # or: pnpm docker:up
pnpm medusa db:migrate  # creates tables, and sample data in an empty database
pnpm medusa user -e admin@example.com -p "<your-password>"

# In the main folder
pnpm dev
```

Copy each `.env.template` to `.env` first. [setup.md](../setup.md) has the full steps.

**If it doesn't start**

| Problem | Fix |
|---|---|
| Can't connect to port 5433 | The containers stop when the computer restarts. Run `podman machine start`, then `pnpm podman:up` |
| Storefront says the publishable key is missing | Copy it from Admin → Settings → Publishable API keys |
| A setting has no effect | Restart. `NEXT_PUBLIC_` settings also need a new storefront build |
| Google or Facebook "isn't available right now" | The keys are missing. See [SOCIAL-LOGIN-SETUP.md](SOCIAL-LOGIN-SETUP.md) |

## 4. Where things are

**Backend, `apps/backend/src`**

| Folder | What |
|---|---|
| `modules/` | Our own modules: `review`, `wishlist`, `contact`, `store_content`, `newsletter`, `stock_alert`, `cart_reminder`, `loyalty`, `online_payment`, `steadfast`. Providers: `sslcommerz`, `smtp`, `facebook_auth` |
| `workflows/` | Business logic. Routes should only call these |
| `api/` | Routes, listed in [API.md](API.md) |
| `api/**/middlewares.ts` | Validation, limits and login checks, joined in `api/middlewares.ts` |
| `subscribers/`, `jobs/` | Reactions to events, and timed work |
| `admin/` | Our admin pages and order page boxes |
| `emails/` | Email texts |
| `utils/` | Shared helpers, such as `rate-limit.ts` and `phone.ts` |
| `medusa-config.ts` | Turns modules on. Optional services are on only when their key is set |

**Storefront, `apps/storefront/src`**

| Folder | What |
|---|---|
| `app/[countryCode]/` | Pages, in the groups `(main)`, `(auth)` and `(checkout)` |
| `feature/<page>/` | Parts of a page |
| `components/ui/` | Basic building blocks, such as `Button` |
| `lib/data/` | Server actions that call Medusa |
| `lib/api/`, `lib/hooks/` | Browser requests and React Query hooks |
| `config/` | Store name, and default homepage texts |
| `proxy.ts` | Adds the country to addresses and protects the account pages |

For one feature's exact files, see [FEATURES.md](FEATURES.md).

## 5. Rules

1. Use the Medusa `sdk`, never a plain `fetch` to `/store/*`. Don't use `JSON.stringify` on SDK bodies.
2. Every button uses `Button` from `components/ui/button.tsx` and is fully rounded (`rounded-full`).
3. Change only what the task needs. Keep it simple.
4. Don't edit `node_modules`, `android`, `ios`, `.next` or anything git ignores.
5. Never commit `.env`. Add new settings, without values, to the `.env.template` files and to `deploy/`.
6. Texts that customers and staff see are short, plain English.
7. One commit for each feature or fix, with only its own files.
8. After changing a module's data model: `pnpm medusa db:generate <module>`, then `pnpm medusa db:migrate`.

## 6. Easy mistakes

**Medusa**

- **Fields go missing without an error.** Medusa drops a store field that isn't on its list. Allow it in `api/store/middlewares.ts`, and don't add a `method` there.
- **Prices are normal amounts.** ৳1,850 is `1850`. Never divide by 100.
- **`db:migrate` also runs `src/migration-scripts`**, once each.
- **Never run `pnpm db:seed` on a live store.** It brings back deleted samples and adds 1,000 stock to items without a stock record.
- **One handler for each workflow hook.** The checkout's `validate` hook is used in `workflows/hooks/refuse-cancelled-payment.ts`. Add new checkout checks there.
- **Medusa's login routes accept more than you expect:** `GET`, encoded letters and any account type. Limits must match `/auth/:actor_type/:auth_provider`, not a fixed path.
- **Cash refunds:** Medusa records a "refund" for cash, although nobody got money back.

**Payments and orders**

- Printing on a product has its own cart route. Never let Medusa's normal cart routes set that data, or printing becomes free.
- A payment that must go back to the customer must never create an order. All decisions happen under the cart's lock in `confirm-online-payment.ts`.
- A refund that is tried again must keep the same refund ID, or money can go out twice.
- Steadfast booking and customer cancellation use the same order lock.
- The admin's own cancel button doesn't use that lock, so don't cancel an order while its parcel is being booked.

**Login**

- Google confirms who owns an email address, so it can connect to an existing account. Facebook doesn't clearly promise this, so it can only create new accounts. Don't "fix" this difference.
- Google and Facebook buttons are hidden in the phone app, because both refuse to work there.
- After a password change, old sessions end through `rejectOldTokens` in `utils/password-session.ts`.

**Storefront**

- This Next.js version uses `proxy.ts`, not `middleware.ts`.
- The default homepage texts exist twice: `config/store-content.ts` in the storefront and `utils/store-content.ts` in the backend. Change both.

## 7. Check your work

| What | Where | Command |
|---|---|---|
| Types | each app | `pnpm exec tsc --noEmit` |
| Lint | main folder | `pnpm lint` |
| Backend unit tests | `apps/backend` | `pnpm test:unit` |
| Backend module tests | `apps/backend` | `pnpm test:integration:modules` |
| Backend API tests | `apps/backend` | `pnpm test:integration:http` |
| One API test file | `apps/backend` | `pnpm test:integration:http orders` |
| Browser tests | `apps/storefront` | `pnpm test:e2e` |

- Backend tests need PostgreSQL on port 5433. They create their own databases and never send real email.
- Browser tests need both apps running and Google Chrome. They create customers and orders in the database they use. Set `E2E_DATABASE` if it isn't `medusa-backend`, and `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` for the admin parts.
- The owner wants fast work with few tokens. Run a type check, say what wasn't tested, and **ask before running browser tests or the full test suite**.

## 8. Decisions already made

| Decision | Reason |
|---|---|
| SSLCommerz, not Stripe | It supports bKash, Nagad, Rocket and local cards. The Stripe packages are still installed but unused |
| No VAT for now | Owner's choice. Ask an accountant before opening |
| Promises such as 30-day returns are sample text | They must be true before the store opens |
| Steadfast for delivery | Built from unofficial instructions, so try one real parcel |
| Online payment is off until `pnpm payments:enable` is run | It must be tested with SSLCommerz's test mode first |
| Brand is the product's **Type** | It's on Medusa's own product form, and the store can filter by it |
| No phone verification | There is no SMS service yet |

## 9. Start a new AI session

Copy this and fill in the task:

```text
Read docs/PROJECT-GUIDE.md first, then only the parts of docs/FEATURES.md that the task needs.
Task: <for example: do D5 from docs/TODO.md>
Keep it fast and simple. No browser and no full test run. Do a type check,
make one commit for each feature, and tell me what wasn't tested.
```

When a feature is finished, update [TODO.md](TODO.md) and [FEATURES.md](FEATURES.md) in the same work, so the next session starts with correct information.
