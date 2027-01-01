<!-- 0. Reference -->
# 0. Reference for more details
Read `docs/PROJECT-GUIDE.md` in the repository root first: current state, rules and easy mistakes.

Open these only when the task needs them:

| Need | File |
|---|---|
| Where a feature's code is | `/docs/FEATURES.md` |
| How to call the API | `docs/API-workflow.md` |
| Login, sign-up and password flows | `docs/auth-workflow.md` |
| Phone app | `/docs/Capacitor-Guide.md`, `docs/mobile-apps/MOBILE_APP_GUIDE.md` |
| Colours, fonts and spacing | `src/app/globals.css` (`DESIGN.md` is older) |
| What the business wants | `/BRD-Ecommerce-Platform.md` |

Paths that start with `/` are in the repository root. `docs/FEATURE-TASK.md`, `docs/ACCEPTANCE-CRITERIA.md`, `docs/common-ecoomence-plan.md`, `docs/FUTURE-PAGES-DRAFTS.MD` and `docs/MEDUSA_SETUP.md` are old plans. `/docs/TODO.md` is the current list.

<!-- 1.Product -->
# Product

**EzCommerce Storefront** is a direct-to-consumer (DTC) e-commerce storefront. While initially styled and seeded for sports apparel and football jerseys, it is architected as an extensible, multi-category storefront supporting apparel, electronics, accessories, and any physical goods.

It operates seamlessly as both a **responsive web application** and a **native mobile application** (Android & iOS) packaged with Capacitor.

## Core Customer Features

- **Storefront & Discovery**:
  - Homepage, editable in the admin (Store content), with hero banners, category strip, featured banners, product grids, editorial tiles, value props, Instagram grid, and newsletter.
  - Product Listing Page (PLP) with multi-criteria filtering (category, price, size, in stock), sorting, and search. Category and collection pages use the same list.
  - Product Detail Page (PDP) with interactive image galleries, variant selection, accordion specs, stock indicators, reviews, and related products.
- **Cart & Wishlist**:
  - Slide-over cart sheet and dedicated cart page (`/cart`).
  - Real-time line item updates and promo codes.
  - Wishlist (`/wishlist`), saved in the customer's account when signed in and in the browser (`localStorage`) for guests, merged on login (`use-wishlist.ts`, `src/lib/data/wishlist.ts`).
- **Checkout & Payments**:
  - Multi-step checkout flow (`/checkout`) supporting both guest and registered shoppers.
  - Region-aware shipping rates and tax calculations via Medusa backend.
  - Cash on Delivery (COD) and optional SSLCommerz online payment.
- **Customer Account Portal**:
  - Full account center (`/account`) with dedicated subpages:
    - Overview (`/account`)
    - Order History & Order Details (`/account/orders`, `/account/orders/details/[id]`), with cancel and return requests
    - Saved Addresses (`/account/addresses`)
    - Profile Information (`/account/profile`)
    - Security & Password Management (`/account/security`)
- **Authentication**:
  - Dedicated auth route group (`(auth)`) supporting Login, Register, Forgot Password, Email Verification, and Google and Facebook buttons (hidden in the phone app, and in a live build unless switched on).
- **Information pages**: `/track-order` (also for guests), `/contact`, `/about`, and the shipping, return, terms and privacy pages.
- **Multi-Region & Localization**:
  - URL-prefixed country routing (e.g. `/[countryCode]/shop`, default `bd`).
  - Region detection via URL segment, edge headers (Cloudflare `cf.country`, Vercel `x-vercel-ip-country`), and cookies.
- **Mobile-First & Native Experience**:
  - Native mobile app integration via **Capacitor 7**.
  - Hardware back button handling, haptic feedback, safe area insets (`pt-safe`, `pb-safe`), theme-synced status bar, and splash screen management.
  - Mobile bottom navigation bar (`BottomNav`) for seamless app-like navigation.

## Brand & Design Direction

- **Editorial Near-Monochrome Aesthetic**: High-contrast black-and-white visual identity (`--ink`, `--canvas`, `--cloud`, `--hairline`, `--charcoal`, `--mute`), photography-first with a single semantic accent color (`--sale` orange-red) for promotions and discounts.
- **Pill-Shaped Buttons**: **All buttons must use pill shape (`rounded-full` / `rounded-pill` / `border-radius: 9999px`)**. This is a non-negotiable brand requirement.
- **Typography**: `Instrument Sans` (`--font-sans`) for crisp body text and `Bebas Neue` (`--font-display`) for bold editorial display headings.
- **Price Presentation**: Discounted items display the sale price in `--sale` accent with original price struck through and discount percentage badge.

<!-- 2.Structure -->
# Project Structure

```
apps/storefront/
├── capacitor.config.ts        # Capacitor 7 mobile app configuration
├── check-env-variables.ts     # Startup environment variable validation
├── next.config.ts             # Next.js 16 configuration (images, remote patterns)
├── package.json
├── docs/                      # Technical guides (API, Auth, Mobile, Medusa setup)
└── src/
    ├── app/                   # Next.js App Router pages and layouts
    │   ├── globals.css        # Tailwind v4 theme, design tokens, safe area utilities
    │   ├── layout.tsx         # Root layout with fonts, RootWrapper, metadata, viewport
    │   └── [countryCode]/     # Region-scoped dynamic route segment
    │       ├── layout.tsx     # Loads the regions once for every page
    │       ├── (auth)/        # Authentication route group
    │       │   ├── layout.tsx
    │       │   ├── login/     # Also login/google and login/facebook (callbacks)
    │       │   ├── register/
    │       │   ├── forgot-password/
    │       │   └── verify-email/
    │       ├── (checkout)/    # Checkout flow route group
    │       │   ├── layout.tsx
    │       │   └── checkout/  # Also payment/[id], the return from SSLCommerz
    │       └── (main)/        # Pages with the shared header and footer (`layout.tsx`)
    │           ├── page.tsx   # Homepage
    │           ├── order/     # Order confirmation
    │           ├── account/   # Customer portal (addresses, orders, profile, security)
    │           ├── cart/      # Dedicated cart page
    │           ├── shop/      # PLP (`page.tsx`) & PDP (`[id]/page.tsx`)
    │           ├── wishlist/  # Wishlist page
    │           ├── categories/, collections/  # [handle] pages
    │           ├── track-order/, contact/
    │           └── about/, shipping-policy/, return-policy/, terms-and-conditions/, privacy-policy/
    ├── components/
    │   ├── ui/                # Base shadcn/ui primitives (button, input, select, sheet, dialog, etc.)
    │   └── shared/            # Cross-cutting project components:
    │                          # - `bottom-nav.tsx` (Mobile bottom navigation bar)
    │                          # - `mobile-initializer.tsx` (Capacitor status bar & back button)
    │                          # - `root-wrapper.tsx` (TanStack Query, NextThemes, Nuqs provider wrapper)
    │                          # - `common-input.tsx`, `auth-input.tsx`, `star-rating.tsx`,
    │                          #   `wishlist-button.tsx`, `json-ld.tsx`
    ├── config/                # App-level constants & metadata
    │   ├── branding.tsx       # Brand name, logo, slogan, social contact links
    │   ├── site.ts            # Store address and name for search engines
    │   ├── store-content.ts   # Default homepage texts (keep equal to the backend's utils/store-content.ts)
    │   └── index.ts
    ├── feature/               # Page-specific feature sections:
    │   ├── account/           # Account sidebar, orders, addresses
    │   ├── auth/              # Google and Facebook buttons and callback
    │   ├── checkout/          # Checkout steps, payment return
    │   ├── contact/, info/, track-order/
    │   ├── home/              # Hero, Header, Footer, CategoryStrip, ProductGrid, ProductCard,
    │   │                      # FeatureBanner, EditorialTiles, ValueProps, FAQ,
    │   │                      # Marquee, Newsletter, show-carts
    │   └── shop/              # ProductGallery, single-product-Info, reviews, ShopGrid, ShopSidebar, ShopToolbar,
    │                          # ShopContent, RelatedProducts, product-accordions
    ├── lib/
    │   ├── api/               # API client wrapper modules (Medusa SDK / custom endpoints)
    │   │   └── products.ts, categories.ts, collections.ts, regions.ts, reviews.ts
    │   ├── capacitor/         # Capacitor native utilities (haptics, back button, status bar, splash)
    │   ├── config.ts          # Medusa JS SDK client singleton initialization
    │   ├── data/              # Server Actions for Medusa API calls ("use server")
    │   │   ├── cart.ts, customer.ts, products.ts, orders.ts, regions.ts,
    │   │   ├── collections.ts, categories.ts, fulfillment.ts, payment.ts,
    │   │   ├── locales.ts, locale-actions.ts, cookies.ts, variants.ts,
    │   │   └── reviews.ts, wishlist.ts, store-content.ts
    │   ├── font.ts            # Google fonts configuration (Instrument Sans, Bebas Neue)
    │   ├── hooks/             # Custom React hooks (use-wishlist)
    │   │   └── api/           # TanStack Query API hooks (use-cart, use-products, use-categories, use-collections, use-regions, use-reviews)
    │   ├── util/              # Pure utility functions (money, get-product-price, sort-products, etc.)
    │   └── utils.ts           # cn() helper (clsx + tailwind-merge)
    ├── modules/store/         # Small store components
    └── proxy.ts               # Next.js middleware proxy (region detection, auth guard, caching)
```

## Key Architectural Conventions

1. **All Customer Routes are Scoped**: Every route resides under `src/app/[countryCode]/`. Never create top-level un-scoped customer pages.
2. **Proxy / Middleware Routing (`src/proxy.ts`)**:
   - Resolves country code from path, edge geo headers, or fallback (`NEXT_PUBLIC_DEFAULT_REGION`).
   - Handles route guards: redirects unauthenticated users accessing `/account` to `/[countryCode]/login`. (The login and register routes redirect already signed-in users themselves, because the proxy cannot validate tokens.)
3. **Data Fetching Paradigm**:
   - Load what a page shows first on the server and pass it down as props (see the homepage and `shop/[id]/page.tsx`). Prices and stock are cached for 60 seconds; `useLiveProduct` refreshes them in the browser on the product page.
   - **Server Components & Server Actions (`src/lib/data/`)**: Always marked `"use server"`. Used for SSR data fetching, cart modifications, customer mutations, and order creation.
   - **Client-side TanStack Query (`src/lib/api/` + `src/lib/hooks/api/`)**: Used for rich client interactivity, dynamic filtering, category queries, and instant updates.
   - **Medusa SDK singleton (`src/lib/config.ts`)**: Always use the shared `sdk` instance for Medusa API requests. Never make raw `fetch` calls to `/store/*`.
4. **Mobile & Capacitor Awareness**:
   - Use safe area utilities (`pt-safe`, `pb-safe`, `min-h-screen-safe`) on sticky headers, bottom navigation, and full-screen views.
   - Use `triggerHaptic()` from `@/lib/capacitor` for tactile feedback on key actions (adding to cart, toggling wishlist, tab switching).
   - Use `useIsNative()` or `isNativePlatform()` to conditionally adjust behavior for mobile apps vs web.
5. **Path Aliases**:
   - Always use aliases: `@/*` (`src/*`), `@lib/*` (`src/lib/*`), `@modules/*` (`src/modules/*`), `@types/*` (`src/types/*`).

<!-- 3.Tech -->
# Tech Stack

## Core Technologies
- **Framework**: Next.js 16.4.x (App Router)
- **React**: React 19.2.x
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS v4 (`@tailwindcss/postcss`, `tw-animate-css`)
- **Icons**: Lucide React (`lucide-react`) + Tabler Icons (`@tabler/icons-react`)
- **State & Data**: TanStack React Query v5 (`@tanstack/react-query`) + `nuqs` (URL query state)
- **Forms & Validation**: `react-hook-form` + `@hookform/resolvers` + `zod`
- **Theming**: `next-themes` (Dark/Light support)
- **Payments**: Cash on Delivery and SSLCommerz's own payment page. The Stripe packages are installed but unused
- **Error reports**: Sentry (`@sentry/nextjs`), only with a DSN
- **Browser tests**: Playwright

## Backend & Commerce
- **Commerce Engine**: Medusa v2 (`@medusajs/js-sdk` 2.25.8, `@medusajs/types` 2.25.8)
- **Backend URL**: `http://localhost:9000` (default)
- **Storefront Dev Port**: `http://localhost:8000` (`--port 8000`)

## Mobile & Capacitor Stack
- **Capacitor Core**: `@capacitor/core` ^7.6.11, `@capacitor/cli` ^7.6.11
- **Platforms**: `@capacitor/android` ^7.6.11, `@capacitor/ios` ^7.6.11
- **Plugins**:
  - `@capacitor/app` ^7.1.2 (App state & minimize)
  - `@capacitor/haptics` ^7.0.5 (Impact & notification haptic vibrations)
  - `@capacitor/keyboard` ^7.0.6 (Keyboard display & viewport resizing)
  - `@capacitor/splash-screen` ^7.0.5 (Native splash launch & dismiss)
  - `@capacitor/status-bar` ^7.0.6 (Native status bar styling & theming)

## Environment Variables

| Variable | Required | Description | Default |
|---|---|---|---|
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | **Yes** | Publishable API key from Medusa Admin | — |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | **Yes** | Medusa v2 backend server URL | `http://localhost:9000` |
| `NEXT_PUBLIC_DEFAULT_REGION` | No | Default fallback country code | `bd` |
| `NEXT_PUBLIC_BASE_URL` | No | Base storefront URL for absolute links | `http://localhost:8000` |
| `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED` | No | `"true"` shows the Google sign-in button on web | `false` |
| `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` | No | `"true"` shows the Facebook sign-in button on web | `false` |
| `NEXT_PUBLIC_SENTRY_DSN` | No | Sentry DSN for client/server error reporting | — |
| `CAPACITOR_SERVER_URL` | No | Override server URL for Capacitor livereload | `http://localhost:8000` |
| `MEDUSA_CLOUD_S3_HOSTNAME` | No | S3 bucket hostname for remote image optimization | — |
| `MEDUSA_CLOUD_S3_PATHNAME` | No | S3 bucket pathname for remote image optimization | — |

## Common Commands

```bash
# Run Next.js storefront dev server (port 8000)
pnpm dev

# Build for production
pnpm build

# Start production server (port 8000)
pnpm start

# Run ESLint & code checks
pnpm lint

# Type check
pnpm exec tsc --noEmit

# Browser tests. Needs the backend and the storefront running. Ask the owner first
pnpm test:e2e

# Format check / fix
pnpm format
pnpm format:fix

# --- Capacitor Mobile Commands ---
# Sync web build/assets to native projects
pnpm cap:sync

# Copy web assets to native projects
pnpm cap:copy

# Open Android Studio
pnpm cap:android

# Open Xcode (macOS only)
pnpm cap:ios

# Run on connected Android device / emulator
pnpm cap:run:android

# Run on iOS device / simulator (macOS only)
pnpm cap:run:ios
```

> **Android Dev Tip**: When testing on a physical Android device connected via USB with live-reload, run:
> ```bash
> adb reverse tcp:8000 tcp:8000
> adb reverse tcp:9000 tcp:9000
> ```

<!-- BEGIN:API-workflow -->
# API Layer Workflow (Medusa SDK + TanStack Query)

When working on API integration, follow the guidelines documented in `docs/API-workflow.md`:

## Architecture
The API layer is structured in 2 complementary layers:

1. **API Wrappers (`src/lib/api/`)**:
   - Wrap Medusa SDK endpoints and custom route handlers.
   - No React hooks or UI logic.
   - Use `sdk.store.*` for standard Medusa store endpoints.
   - Use `sdk.client.fetch()` for custom backend endpoints.
   - Never use manual `JSON.stringify()` for request bodies (the SDK handles serialization).
   - Export one `<module>Api` object per file.

2. **API Hooks (`src/lib/hooks/api/`)**:
   - Wrap API wrappers with TanStack Query.
   - Use `useQuery` for GET requests.
   - Use `useMutation` for POST, PATCH, PUT, and DELETE operations.
   - Define query keys in a `*_KEYS` constant at the top of the file.
   - Invalidate related query keys upon successful mutation.

3. **Server Actions (`src/lib/data/`)**:
   - Use for SSR data loading, cart cookies, customer session cookies, and server-side checkout handling.
   - Must include `"use server"` directive at the top.

<!-- END:API-workflow -->

<!-- BEGIN:modification-permission -->
## Modification Permissions

- **Do NOT modify** `node_modules/`, `.next/`, `android/`, `ios/`, or any files listed in `.gitignore`.
- **Pill-shaped Buttons**: Per brand guidelines, all buttons must always be styled with `rounded-full` (`rounded-pill`). No square or slightly rounded buttons.
- **SDK-Only Requests**: Always use the Medusa SDK instance (`sdk`) or `@lib/data/` Server Actions for backend calls. Never make raw fetch calls to `/store/*`.
- **CORS Configuration**: If you adjust port numbers, ensure the Medusa backend `.env` `STORE_CORS` includes the client origin (e.g. `http://localhost:8000`).
<!-- END:modification-permission -->

<!-- BEGIN:behavioral-guidelines -->
## 1. Think Before Coding
**Don't assume. Don't hide confusion. Surface tradeoffs.**
- State assumptions explicitly. If uncertain, ask.
- If multiple approaches exist, explain the tradeoffs before deciding.
- Push back when simpler solutions exist.

## 2. Simplicity First
**Minimum code that solves the problem. Nothing speculative.**
- No features beyond what was asked.
- No single-use abstractions or speculative flexibility.
- If 50 lines can do the work cleanly, don't write 200 lines.

## 3. Surgical Changes
**Touch only what you must. Clean up only your own mess.**
- Don't format or refactor unrelated code.
- Match existing repository patterns and conventions.
- Remove imports and variables made unused by your changes.

## 4. Goal-Driven Execution
**Define success criteria. Loop until verified.**
- Verify changes compile and build cleanly.
- Test both web and mobile-responsive viewport interactions when modifying UI components.
<!-- END:behavioral-guidelines -->
