# Merge notes: `feat/fix-defects-and-performance` into `main`

This branch holds most of the store's features. `main` has no commits that are missing here, so there should be no conflicts.

## What's new

- **Shopping:** reviews, account wishlist, category and collection pages, real best sellers, editable homepage
- **Orders:** emails, guest tracking, cancel and return requests, Steadfast, SSLCommerz
- **Login:** Google, Facebook, safer sessions and limits on password guessing
- **Pages:** policies, contact messages, Google search basics
- **Technical:** Medusa 2.25.8, Next.js 16.4.6, hosting files, error reports, GitHub checks

Details are in [FEATURES.md](FEATURES.md).

## Before you merge

- [ ] Open the pull request and wait for the GitHub checks. This is their first run, so the workflow itself may need a small fix.
- [ ] If a check fails, fix it on this branch first. The last login and payment changes were never tested.
- [ ] Choose **Create a merge commit**, not **Squash and merge**. Squash turns all separate commits into one.

## After you merge

On every computer that runs the store:

1. Use Node 22.22 or newer, then run `pnpm install`.
2. Compare your `.env` files with the `.env.template` files. They are no longer in git, so **keep a copy of your `.env` files before switching branches**.
3. Back up the database, then run in `apps/backend`:
   ```bash
   pnpm medusa db:migrate --execute-all-links
   ```
   It adds the tables for reviews, wishlist, messages, store content, online payments and Steadfast. It also adds return reasons and puts sizes in the right order.
4. Restart both apps.

The development database on the owner's computer already has these changes.

## New settings

All of these are optional while developing. Without its key, a service stays off.

| Settings | Turns on | Guide |
|---|---|---|
| `SMTP_*`, `EMAIL_FROM`, `STOREFRONT_URL`, `BACKEND_PUBLIC_URL`, `STORE_NOTIFICATION_EMAIL` | Emails | [FEATURES.md](FEATURES.md), section 1 |
| `GOOGLE_*`, `FACEBOOK_*`, `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED`, `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` | Google and Facebook login | [SOCIAL-LOGIN-SETUP.md](SOCIAL-LOGIN-SETUP.md) |
| `SSLCOMMERZ_*` | Online payment | [OWNER-GUIDE.md](OWNER-GUIDE.md) |
| `STEADFAST_*` | Courier | [OWNER-GUIDE.md](OWNER-GUIDE.md) |
| `REDIS_URL` | Shared limits and safe background work | [FEATURES.md](FEATURES.md), section 3 |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | Error reports | [FEATURES.md](FEATURES.md), section 13 |

A live server refuses to start without strong `JWT_SECRET` and `COOKIE_SECRET` values and public `https://` addresses. With SSLCommerz on, `SSLCOMMERZ_SANDBOX` must also be exactly `true` or `false`.

## Known risks

- **Old secrets are public.** Earlier `.env` files are still in the GitHub history. Use new values for everything on the live store.
- **Not tried with real services:** email, Google, Facebook, SSLCommerz, Steadfast and Sentry.
- **Hosting files have never been run in full.**

## If something goes wrong

Undo the merge with `git revert -m 1 <merge-commit>`. The new database tables can stay, because the old code ignores them. To undo database changes as well, restore the backup from step 3.
