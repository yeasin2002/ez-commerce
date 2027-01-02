# Missing features (section B of docs/TODO.md)

Status: ready-for-agent

Build B3-B11, B13, B14, B15, B17 and B20. Skipped for now: B1, B2, B12, B16, B18, B19.

## Shared rules

- Work in the shared folder on `main`. No branches, worktrees, stash, checkout or reset. Never push.
- The store will sell many kinds of products. Nothing may assume jerseys.
- No browser, no browser tests, no full test suite, no build. Type check with `pnpm exec tsc --noEmit`, and run only your own new test file.
- Other agents edit other files at the same time. Ignore type errors in files you don't own.
- Edit only files your group owns, plus new files. If a file of another group needs a change, don't touch it: put the exact snippet and place in your report under "Wiring".
- Everyone may add lines to `medusa-config.ts`, `src/api/middlewares.ts`, `src/api/store/middlewares.ts` and both `.env.template` files. Read them again right before editing and change only your lines.
- Don't edit `docs/`. Put 2-4 lines for each feature in your report: what it does, main files, settings, new routes.
- Generate migrations, but don't run `db:migrate` on the development database. The lead does that.
- No new packages.

## Test seams (agreed)

Backend behaviour is tested through its HTTP routes, in one new file per backend feature in `apps/backend/integration-tests/http/`. Jobs are tested by calling the job and reading the result through a route or the fake mail server. Storefront code has no unit test setup, so it is only type checked.

## Groups

| Group | Tickets | Owns |
|---|---|---|
| 1 Catalog | B6, B7, B8 | `feature/shop/Shop*`, `use-shop-products.ts`, `feature/home/Header.tsx`, `bottom-nav.tsx`, category and collection pages, `shop/page.tsx`, `lib/data` + `lib/api` + hooks for products and categories, `sort-products.ts`, `product-option-filters.ts`, backend `reviews` routes |
| 2 Discovery | B9, B14, B15, B20 | `HeaderSearch.tsx`, home `page.tsx`, `ProductGrid.tsx`, `ProductCard.tsx`, `shop/[id]/page.tsx`, `RelatedProducts.tsx`, sold-count code |
| 3 Buying | B3, B5, B13, B17 | `single-product-Info.tsx`, `product-accordions.tsx`, cart page, `show-carts.tsx`, checkout, `lib/data/cart.ts`, `lib/data/orders.ts`, order pages, `feature/account` |
| 4 Messages | B4, B10, B11 | `src/emails`, `src/jobs`, `src/subscribers`, newsletter module, routes, admin page and `Newsletter.tsx` |
