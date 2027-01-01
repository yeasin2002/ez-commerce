#!/usr/bin/env bash
# Saves the production database to one file and deletes backups older than KEEP_DAYS.
# Usage: bash backup.sh    Settings: BACKUP_DIR, KEEP_DAYS, COMPOSE
set -euo pipefail
cd "$(dirname "$0")"
COMPOSE=${COMPOSE:-docker compose -f docker-compose.production.yml}
BACKUP_DIR=${BACKUP_DIR:-$HOME/ez-commerce-backups}
KEEP_DAYS=${KEEP_DAYS:-14}

umask 077 # Backups contain customer data: only this user can read them
mkdir -p "$BACKUP_DIR"
file="$BACKUP_DIR/medusa-$(date +%Y-%m-%d-%H%M%S).dump"
trap 'rm -f "$file.partial"' EXIT

$COMPOSE exec -T postgres pg_dump -U medusa -Fc medusa > "$file.partial"
# Reads the file back, so a broken backup never replaces an old good one
$COMPOSE exec -T postgres pg_restore --list < "$file.partial" > /dev/null
mv "$file.partial" "$file"

find "$BACKUP_DIR" -name 'medusa-*.dump' -mtime "+$KEEP_DAYS" -delete
echo "Saved $file"
