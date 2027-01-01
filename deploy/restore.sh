#!/usr/bin/env bash
# Replaces the production database with a backup. The current one stays in the server under another
# name. Usage: bash restore.sh <file>
set -euo pipefail
file=$(realpath "${1:?Usage: bash restore.sh <file>}")
cd "$(dirname "$0")"
COMPOSE=${COMPOSE:-docker compose -f docker-compose.production.yml}
sql() { $COMPOSE exec -T postgres psql -U medusa -d postgres -v ON_ERROR_STOP=1 -qc "$1" < /dev/null; }

read -rp "Replace the production database with $(basename "$file")? Type yes: " answer
[ "$answer" = yes ] || exit 1

# Fills a new database first, so a broken file changes nothing
sql 'DROP DATABASE IF EXISTS medusa_restored'
sql 'CREATE DATABASE medusa_restored'
$COMPOSE exec -T postgres pg_restore -U medusa -d medusa_restored --no-owner --exit-on-error < "$file"

old="medusa_before_$(date +%Y%m%d_%H%M%S)"
$COMPOSE stop backend
trap '$COMPOSE up -d backend' EXIT # Also brings the store back when a step below fails
sql "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('medusa', 'medusa_restored')" > /dev/null
# Together, so the store never ends up without a database
sql "BEGIN; ALTER DATABASE medusa RENAME TO $old; ALTER DATABASE medusa_restored RENAME TO medusa; COMMIT"
# Waiting events and cached data belong to the old database
$COMPOSE exec -T redis redis-cli FLUSHALL < /dev/null

echo "Restored. The previous database is now called $old. Delete it when you no longer need it."
