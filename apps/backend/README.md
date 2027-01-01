# EZ Commerce backend

Medusa 2.25.8 server and admin for the EZ Commerce store. Runs on `http://localhost:9000`, with the admin at `/app`.

## Start

```bash
pnpm podman:up          # PostgreSQL (5433), Redis and MinIO. Or: pnpm docker:up
pnpm medusa db:migrate  # Tables, and sample data in an empty database
pnpm medusa user -e admin@example.com -p "<your-password>"
pnpm dev
```

Copy `.env.template` to `.env` first. Full steps: [setup.md](../../setup.md).

## What we added to Medusa

| Folder | What |
|---|---|
| `src/modules` | Reviews, wishlist, contact messages, store content, newsletter, online payments, Steadfast, and the SSLCommerz, SMTP and Facebook login providers |
| `src/workflows` | Business logic |
| `src/api` | Routes, listed in [docs/API.md](../../docs/API.md) |
| `src/admin` | Pages for messages, reviews, store content, online payments and the newsletter, and boxes on the order page |
| `src/emails`, `src/subscribers`, `src/jobs` | Emails, reactions to events and timed work |

## Checks

```bash
pnpm exec tsc --noEmit
pnpm lint
pnpm test:unit
pnpm test:integration:modules
pnpm test:integration:http
```

The integration tests need PostgreSQL on port 5433. They create their own databases.

## More

- [Project guide](../../docs/PROJECT-GUIDE.md), with the easy mistakes
- [Features](../../docs/FEATURES.md)
- [Podman](PODMAN.md)
- [Going live](../../deploy/README.md)
- [Medusa documentation](https://docs.medusajs.com)
