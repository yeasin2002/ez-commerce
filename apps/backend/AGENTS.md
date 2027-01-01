> Read `docs/PROJECT-GUIDE.md` in the repository root first: current state, rules and easy mistakes. Our routes are in `docs/API.md`, and each feature's files are in `docs/FEATURES.md`.

# Product Overview

**ez-commerce** is a headless e-commerce backend built on [Medusa v2](https://docs.medusajs.com). It provides core commerce primitives — products, variants, inventory, regions, sales channels, shipping, and tax — that can be consumed by any frontend or storefront.

The backend exposes two API surfaces:

- **Store API** (`/store/*`) — public-facing endpoints for customer-facing storefronts
- **Admin API** (`/admin/*`) — authenticated endpoints for managing the store

The project includes custom modules (reviews, wishlist, contact, store content, newsletter, Steadfast courier, online payment) and providers (SSLCommerz, SMTP, Facebook login) and seed data covering sportswear/jersey products, with Bangladesh (`bd`, BDT) as the primary market.

<!-- 2.strcuture -->

# Project Structure

## Root Layout

```
apps/backend/
├── src/                      # All application source code
├── medusa-config.ts          # Medusa project configuration (DB, CORS, secrets)
├── instrumentation.ts        # Sentry error reports (only with SENTRY_DSN)
├── integration-tests/        # HTTP tests, and fake SMTP, Google, SSLCommerz and Steadfast servers
├── Dockerfile                # Live image, see /deploy
├── eslint.config.ts          # ESLint configuration
├── jest.config.js            # Jest test runner configuration
├── tsconfig.json             # TypeScript compiler options
├── .env                      # Local environment variables (not committed)
├── .env.template             # Template for required env vars
└── .medusa/                  # Build artifacts (auto-generated, not edited manually)
    ├── server/               # Compiled server output
    ├── client/               # Compiled admin UI output
    └── types/                # Generated type declarations
```

## Source Directory (`src/`)

Medusa v2 uses a **file-system based routing and registration** convention. Each folder under `src/` maps to a specific Medusa extension point:

```
src/
├── api/                      # Custom API route handlers
│   ├── admin/                # Admin API extensions (/admin/*)
│   │   └── <route>/
│   │       └── route.ts      # Named exports: GET, POST, PUT, DELETE, PATCH
│   ├── store/                # Store API extensions (/store/*)
│   │   └── <route>/
│   │       └── route.ts      # Named exports: GET, POST, PUT, DELETE, PATCH
│   ├── auth/                 # Login limits and session checks
│   ├── hooks/                # Calls from SSLCommerz and Steadfast
│   └── middlewares.ts        # Joins every middlewares.ts
├── admin/                    # Admin pages and order page widgets
├── emails/                   # Email texts and sending
├── utils/                    # Shared helpers (rate-limit, phone, password-session, ...)
├── scripts/                  # Commands run by hand (enable-online-payment)
├── modules/                  # Custom Medusa modules (services, models, migrations)
├── workflows/                # Custom Medusa workflows (multi-step business logic)
├── subscribers/              # Event subscribers (react to Medusa events)
├── jobs/                     # Scheduled/background jobs
├── links/                    # Module link definitions (cross-module relationships)
└── migration-scripts/        # One-off data migration and seed scripts
    └── initial-data-seed.ts  # Initial store data seeding
```

## Conventions

### API Routes

- Each route lives in its own folder under `src/api/admin/` or `src/api/store/`
- The file must be named `route.ts`
- HTTP methods are exported as named async functions: `GET`, `POST`, `PUT`, `DELETE`, `PATCH`
- Use `MedusaRequest` and `MedusaResponse` from `@medusajs/framework/http` for typing

```ts
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ ... })
}
```

### Workflows

- Use Medusa's built-in core workflows from `@medusajs/medusa/core-flows` before writing custom ones
- Custom workflows go in `src/workflows/`
- Medusa allows one handler for each workflow hook. The checkout's `validate` hook is in `src/workflows/hooks/refuse-cancelled-payment.ts`
- Workflows receive a `MedusaContainer` and use `container.resolve()` to access services

### Modules

- Custom modules go in `src/modules/`
- Unit tests for a module live in `src/modules/<name>/__tests__/`

### Migration Scripts

- One-off scripts go in `src/migration-scripts/`
- Each script exports a default `async function({ container })`. `medusa db:migrate` runs every script once; `medusa exec` runs one by hand

### Admin UI Extensions

- Admin extensions live under `src/admin/`
- i18n strings are in `src/admin/i18n/`
- Uses React 19 + react-router-dom 7 + @tanstack/react-query 5

<!-- 3.tech -->

# Tech Stack

## Runtime & Language

- **Node.js** >= 22.22
- **TypeScript** 5.x — strict null checks enabled, ES2021 target, Node16 module resolution
- **TSX/JSX** via `react-jsx` transform (for admin UI extensions)

## Framework

- **Medusa v2** (`@medusajs/medusa` 2.25.8) — core commerce framework
- **@medusajs/framework** — base utilities, HTTP types, container, query, workflows
- **@medusajs/admin-sdk** — admin UI extension support

## Key Libraries

| Package                   | Purpose                |
| ------------------------- | ---------------------- |
| `zod` 4.x                 | Schema validation      |
| `react` + `react-dom` 19  | Admin UI extensions    |
| `react-router-dom` 7      | Admin UI routing       |
| `@tanstack/react-query` 5 | Admin UI data fetching |
| `react-i18next`           | Admin UI i18n          |

## Testing

- **Jest** 29 with `@swc/jest` transformer (SWC for fast TypeScript compilation)
- Three test suites, each with its own command:
  - `test:integration:http` — HTTP integration tests in `integration-tests/http/*.spec.[jt]s`
  - `test:integration:modules` — module tests in `src/modules/*/__tests__/`
  - `test:unit` — unit tests matching `src/**/__tests__/*.unit.spec.[jt]s`

## Linting

- ESLint via `@medusajs/eslint-plugin` recommended config (`eslint.config.ts`)

## Build Output

- Compiled output goes to `.medusa/server/` (excluded from source control)
- Admin client assets go to `.medusa/client/`

## Common Commands

```bash
# Development server with hot reload
pnpm dev

# Production build
pnpm build

# Start production server
pnpm start

# Lint
pnpm lint

# Run unit tests
pnpm test:unit

# Run HTTP integration tests
pnpm test:integration:http

# Run module integration tests
pnpm test:integration:modules

# Migrations, and sample data in an empty database
pnpm medusa db:migrate

# Type check
pnpm exec tsc --noEmit
```

## Environment Variables

All secrets are loaded from `.env` (see `.env.template`). Required vars:

- `DATABASE_URL` — PostgreSQL connection string
- `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` — CORS origins
- `JWT_SECRET`, `COOKIE_SECRET` — auth secrets

Optional services (`SMTP_*`, `GOOGLE_*`, `FACEBOOK_*`, `SSLCOMMERZ_*`, `STEADFAST_*`, `SENTRY_DSN`, `REDIS_URL`) stay off until their key is set. Add a new setting to `.env.template` and to `/deploy` as well.



<!-- BEGIN:modification-permission -->
## no modification permission. 
Do not do any modification in node_modules or any other file/folder that are in .gitignore. 

<!-- END:modification-permission -->


<!-- BEGIN:behavioral-guidelines -->

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:

- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## Restricted file or this file: you don't need to edit.

- node_modules/
- android
  These are the files that are restricted and not only that. That folder or file that is mentioned in the.gitignore, do not edit or modify anything on that particular file or folder.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

<!-- END:behavioral-guidelines -->
