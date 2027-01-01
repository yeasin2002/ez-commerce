# Production on one server

Docker Compose runs PostgreSQL, Redis, the backend, the storefront and Caddy. Caddy gets the https certificates by itself and is the only service that the internet can reach.

You need a Linux server with Docker, two domains that point to it (one for the store, one for the backend), open ports 80 and 443, and a bucket for product images at an S3 compatible service.

## First start

Run everything in this folder. With Podman, write `podman compose` instead of `docker compose`.

```bash
cp .env.template .env && chmod 600 .env   # then fill it in
alias dc="docker compose -f docker-compose.production.yml"

# 1. Database, backend and Caddy
dc up -d --build backend caddy

# 2. Your admin account
dc exec backend node node_modules/@medusajs/cli/cli.js user -e you@example.com -p "a long password"

# 3. Sign in at https://API_DOMAIN/app, copy Settings > Publishable API keys into .env, then:
dc up -d --build
```

The first start fills the empty database with the regions, shipping prices and **sample products** of `apps/backend/src/migration-scripts/initial-data-seed.ts`. The sample products are drafts, so customers can't see or order them and the store starts empty. Check the shipping prices, then add your own products, or edit a sample and set it to Published in the admin.

The backend refuses to start when `JWT_SECRET` or `COOKIE_SECRET` is missing or still the default, or when an address of the store isn't a public https address.

To take online payments, fill in `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD`, and choose what `SSLCOMMERZ_SANDBOX` is. The backend refuses to start with a store ID and any other value:

- `false` takes real money, with the store ID and password of your live SSLCommerz account.
- `true` uses the test system of SSLCommerz, with the store ID and password of a test account. Nobody pays, but the store still creates orders that look paid. Never leave it on in an open store. The admin shows a "Test mode" warning under Online payments and on those orders.

Then start again and offer online payment once:

```bash
dc exec backend node node_modules/@medusajs/cli/cli.js exec src/scripts/enable-online-payment.js
```

## Update

```bash
bash backup.sh && git pull && dc up -d --build
```

The `migrate` service updates the database before the new backend starts. If it fails, the backend stays off: read `dc logs migrate`.

The storefront image contains the publishable key, the domains and the other `NEXT_PUBLIC_` and `MEDUSA_CLOUD_` values. Build it again after changing one.

## Another database

The database in this setup has no SSL, because only the containers of this server can reach it. That is why its address ends with `?sslmode=disable`. Never use that for a database on another server.

For a managed database, change `DATABASE_URL` in `docker-compose.production.yml`. The end of the address decides how the connection is protected:

- `?sslmode=verify-full` encrypts it and checks the certificate. Use this when the provider has a certificate from a public authority.
- `?sslmode=verify-full&sslrootcert=/run/db-ca.pem` does the same with the provider's own CA certificate. Mount that file into the `migrate` and `backend` services.
- `?sslmode=no-verify` encrypts it without checking the certificate. Use it only on a private network.

Don't leave `sslmode` out: migrations would use SSL, but the running store would not. Migrations always encrypt the connection to a managed database, but Medusa doesn't check the certificate for them. `backup.sh` and `restore.sh` only work with the bundled database, so use the backups of the provider.

## Backups

`bash backup.sh` saves the database to `~/ez-commerce-backups` and deletes backups older than 14 days. Change this with `BACKUP_DIR` and `KEEP_DAYS`. Run it every night with `crontab -e`:

```
0 3 * * * bash /path/to/ez-commerce/deploy/backup.sh >> ~/ez-commerce-backup.log 2>&1
```

- Copy the backups to another place as well. A backup on the same disk is lost with the server.
- They contain customer data, so keep them private.
- They don't contain product images. Turn on versioning or backups for the bucket.

`bash restore.sh <file>` puts a backup back. The database it replaces stays in PostgreSQL under another name. Try a restore on a test server before you need it. With Podman, set `COMPOSE="podman compose -f docker-compose.production.yml"` for both scripts.

## Visitor addresses, and adding a CDN

The backend limits some attempts by visitor address, and trusts the address it gets from exactly one proxy: Caddy. So never publish port 9000 of the backend.

A CDN such as Cloudflare is a second proxy. Before you turn it on, fill in the `trusted_proxies` part of `Caddyfile` with the address ranges of the CDN, and let the firewall accept ports 80 and 443 only from them. Otherwise all visitors share one limit, or someone can go around the CDN and invent an address.
