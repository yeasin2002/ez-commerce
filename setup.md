# Local Environment Setup

Summary of the current local development setup (see [README.md](README.md) for full step-by-step instructions).

## Documentation

- [Store Owner Guide](docs/OWNER-GUIDE.md) — custom admin pages and pre-launch checklist
- [Features Reference](docs/FEATURES.md) — developer guide to features, paths, env vars, and tests
- [Production Deployment](deploy/README.md) — Docker Compose setup for one server

## Local Services & Ports

Start local infrastructure from `apps/backend` with `pnpm docker:up` (or `pnpm podman:up`):

| Service | Host Port | Notes |
| --- | --- | --- |
| **Storefront (Next.js 16.4.6)** | `8000` | `http://localhost:8000` |
| **Backend (Medusa 2.25.8)** | `9000` | `http://localhost:9000` (Admin at `http://localhost:9000/app`) |
| **PostgreSQL 15** | `5433` | Container port `5432` mapped to host `5433` (`postgres://postgres@127.0.0.1:5433/medusa-backend`) |
| **Redis 7** | `6379` | Optional (`REDIS_URL=redis://localhost:6379`) |
| **MinIO (S3 media)** | `9010` / `9001` | S3 API on `9010`, console on `9001` |

## Setup Checklist

1. **Install dependencies** (Node.js >= 22.22.0, pnpm >= 11):
   ```bash
   pnpm install
   ```
2. **Backend env**: copy `apps/backend/.env.template` to `apps/backend/.env` and set `DATABASE_URL` (port `5433`), `STORE_CORS=http://localhost:8000`, `JWT_SECRET`, and `COOKIE_SECRET`.
3. **Database migrations & sample data** (run in `apps/backend`):
   ```bash
   pnpm medusa db:migrate
   ```
   This creates or updates the tables and runs each script in `src/migration-scripts` once, so an empty database also gets the regions, shipping options, and sample products. `pnpm db:seed` runs the seed again. Don't run it on a live store: it brings back deleted samples and gives 1,000 units to every item that has no stock record in the Dhaka warehouse.
4. **Create an admin user** (run in `apps/backend`):
   ```bash
   pnpm medusa user -e admin@example.com -p "<your-password>"
   ```
5. **Storefront env**: copy `apps/storefront/.env.template` to `apps/storefront/.env` and paste the publishable API key from Admin → Settings → Publishable API keys into `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`.
6. **Start both apps** from the repo root:
   ```bash
   pnpm dev
   ```
   This starts `apps/storefront` on `http://localhost:8000` and `apps/backend` on `http://localhost:9000`. (There is no `apps/web` app on port `3000`.)
