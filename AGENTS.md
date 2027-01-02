# Start here

Read `docs/PROJECT-GUIDE.md` before you change anything. It has the current state, the rules, easy mistakes and past decisions. Then open only what the task needs:

| Need | File |
|---|---|
| Where a feature's code is, and its settings | `docs/FEATURES.md` |
| Our own API routes | `docs/API.md` |
| What is done, what is left, and task numbers such as "B1" | `docs/TODO.md` |
| All documents | `docs/README.md` |
| Backend work | `apps/backend/AGENTS.md` |
| Storefront work | `apps/storefront/AGENTS.md` |

**How the owner wants to work**

- Fast, and with few tokens. Run a type check, and ask before opening a browser or running browser tests or full test suites. Say plainly what wasn't tested.
- One commit for each feature or fix, with only its own files. Push only when the owner asks.
- Short, plain English in reports.
- When a feature is finished, update `docs/TODO.md` and `docs/FEATURES.md`.


# Product

**EZ Commerce** is a direct-to-consumer online store for Bangladesh. It starts with sportswear and jerseys but will sell many kinds of products, so don't write code or texts that only fit jerseys.

## Target Users
- **Guest shoppers** — browse, buy and track an order without an account
- **Registered customers** — saved addresses, order history, wishlist, reviews, cancel and return requests
- **Store staff** — run the store in the Medusa admin

## Main Features
- Homepage that can be edited in the admin
- Shop page with search, filters (category, price, size, in stock) and sorting; category and collection pages; product pages with variants, stock and reviews
- Cart with promo codes, and checkout with or without an account
- Payments: Cash on Delivery, and optional SSLCommerz online payment
- Delivery: Steadfast courier from the admin order page
- Login with email and password, and optional Google and Facebook login
- Order emails, order tracking, contact messages and policy pages
- Country in the address (`/[countryCode]/...`, default `bd`)
- Android app project with Capacitor

SMS isn't built. See `docs/SMS-GUIDE.md`.

## Brand Direction
- Bold, high-contrast black-and-white visual identity
- Pill-shaped (fully rounded) buttons throughout — this is a hard brand requirement
- Premium, minimal feel with generous spacing
- Product cards show strike-through original price when discounted


# Project Structure

```
ez-commerce/
├── apps/
│   ├── backend/             # Medusa v2 backend and admin
│   ├── storefront/          # Next.js storefront
│   └── storefront-template/ # Old reference — do not modify, skip in checks
├── deploy/                  # Docker Compose, Caddy, backup and restore for the live store
├── docs/                    # Project documentation, start with docs/README.md
├── .github/workflows/       # Automatic checks on GitHub
├── .claude/agents/          # Roles for AI sub-agents
├── .agents/skills/          # Agent skill definitions
├── turbo.json               # Turborepo pipeline config
├── pnpm-workspace.yaml      # pnpm workspaces config
└── package.json             # Root scripts and shared devDependencies
```

## Backend Conventions (`apps/backend`)
- API routes are file-based: `src/api/<prefix>/<path>/route.ts`, exporting `GET`, `POST` and so on
- Business logic belongs in workflows (`createWorkflow`/`createStep`), not in route handlers
- Validate input with zod in a `middlewares.ts`, and join it in `src/api/middlewares.ts`
- Each custom module has its own folder in `src/modules/` with `models/`, `service.ts` and `index.ts`, and is registered in `medusa-config.ts`
- After changing a module's data model, run `pnpm medusa db:generate <module-name>` then `pnpm medusa db:migrate`
- Medusa silently drops store fields that aren't allowed. Allow them in `src/api/store/middlewares.ts`

## Storefront Conventions (`apps/storefront`)
- All pages live under `src/app/[countryCode]/`, in the groups `(main)`, `(auth)` and `(checkout)`
- `src/proxy.ts` detects the region and adds the country to the address (this Next.js version doesn't use `middleware.ts`)
- Server actions in `src/lib/data/` are marked `"use server"` and use the `sdk` from `src/lib/config.ts`
- Browser requests go through `src/lib/api/` and the hooks in `src/lib/hooks/api/`
- Page sections go in `src/feature/<page>/`; reusable UI goes in `src/components/ui/` (shadcn/ui pattern)
- Use the path aliases `@/`, `@lib/`, `@modules/` and `@types/`, never `../../` across major folders
- Style with Tailwind and `cn()`. Forms use `react-hook-form` with `zod`
- Buttons must use `Button` from `src/components/ui/button.tsx`


# Tech Stack

| Part | Versions |
|---|---|
| Monorepo | pnpm 11 workspaces, Turborepo 2, Node 22.22 or newer, TypeScript 5 |
| Backend (`@dtc/backend`) | Medusa 2.25.8, PostgreSQL 15, Redis 7 (optional in development), Jest |
| Storefront (`storefront`) | Next.js 16.4, React 19, Tailwind CSS 4, TanStack Query 5, Playwright |
| Phone app | Capacitor 7 |
| Checks | ESLint 9, Prettier 3 |

## Common Commands

### Root
```bash
pnpm dev                  # Start the backend (9000) and storefront (8000)
pnpm build                # Build both apps
pnpm lint                 # Lint both apps
pnpm test                 # Backend tests
pnpm backend:dev          # Start backend only
pnpm storefront:dev       # Start storefront only
```

### Backend (run from `apps/backend`)
```bash
pnpm podman:up                        # Start PostgreSQL (5433), Redis and MinIO (or docker:up)
pnpm medusa db:migrate                # Migrations, and sample data in an empty database
pnpm medusa db:generate <module>      # Generate migrations for a module
pnpm medusa user -e <email> -p <pass> # Create admin user
pnpm payments:enable                  # Offer online payment, after testing it
pnpm test:unit                        # Unit tests
pnpm test:integration:http            # HTTP integration tests
pnpm test:integration:modules         # Module integration tests
```

Never run `pnpm db:seed` on a live store: it brings back deleted samples and adds stock.

### Storefront (run from `apps/storefront`)
```bash
pnpm dev                  # Next.js dev server on port 8000
pnpm build                # Production build
pnpm lint                 # ESLint
pnpm test:e2e             # Browser tests, with both apps running (ask first)
```

Type check, in each app: `pnpm exec tsc --noEmit`

## Environment Variables

Each app has an `.env.template` that explains every setting. Copy it to `.env`, which git ignores.

- **Backend, required:** `DATABASE_URL`, `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`, `JWT_SECRET`, `COOKIE_SECRET`
- **Backend, optional:** `REDIS_URL`, `STOREFRONT_URL`, `BACKEND_PUBLIC_URL`, and the groups `SMTP_*`, `GOOGLE_*`, `FACEBOOK_*`, `SSLCOMMERZ_*`, `STEADFAST_*`, `S3_*`, `SENTRY_DSN`. Without its key, a service stays off
- **Storefront, required:** `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, `NEXT_PUBLIC_MEDUSA_BACKEND_URL`
- **Storefront, optional:** `NEXT_PUBLIC_DEFAULT_REGION`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED`, `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED`, `NEXT_PUBLIC_SENTRY_DSN`


## Agent skills

The `mattpocock-skills` plugin is set up for this project. The owner's rules at the top of this file come before a skill's own steps: ask before running full test suites or starting sub-agents, work on `main`, and don't push unless asked.

### Issue tracker

Tickets and specs are local files in `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one set for the whole project. See `docs/agents/domain.md`.


## no modification permission. 
Do not do any modification in node_modules or any other file/folder that are in .gitignore. 


## 3. Important Rules to Keep in Mind

1. **SDK-Only API requests**: Always use the imported `sdk` instance or functions from `@lib/data/` for fetching data from the backend. Never perform raw `fetch` calls to `/store/*`.
2. **CORS Configuration**: The Medusa Backend expects `STORE_CORS` to list all client origins. If you change the storefront port (defaults to `8000`), make sure to append it to `STORE_CORS` in the backend environment.
3. **Pill-shaped Buttons**: Per the storefront rules (`apps/storefront/AGENTS.md`), all buttons must always be styled with `rounded-full` (pill shape). No exceptions.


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