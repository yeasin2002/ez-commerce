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

The first start fills the empty database with the regions, shipping prices and **sample products** of `apps/backend/src/migration-scripts/initial-data-seed.ts`. Check the prices and replace the products before you open the store.

The backend refuses to start when `JWT_SECRET` or `COOKIE_SECRET` is missing or still the default, or when an address of the store is missing.

After you fill in the SSLCommerz values, start again and offer online payment once:

```bash
dc exec backend node node_modules/@medusajs/cli/cli.js exec src/scripts/enable-online-payment.js
```

## Update

```bash
bash backup.sh && git pull && dc up -d --build
```

The `migrate` service updates the database before the new backend starts. If it fails, the backend stays off: read `dc logs migrate`.

The storefront image contains the publishable key, the domains and the other `NEXT_PUBLIC_` and `MEDUSA_CLOUD_` values. Build it again after changing one.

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
