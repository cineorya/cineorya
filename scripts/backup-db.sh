#!/usr/bin/env bash
# Dumps the production PostgreSQL database to a timestamped .sql file.
# Reads POSTGRES_USER/POSTGRES_DB from .env.prod — never pass credentials
# as command-line args (they'd end up in shell history / `ps`).
#
# Usage (from the repo root, on the server):
#   ./scripts/backup-db.sh
#
# Run this before any `prisma migrate deploy` that applies a new migration,
# and before any other risky production change.
set -euo pipefail

cd "$(dirname "$0")/.."

ENV_FILE="${ENV_FILE:-.env.prod}"
if [ ! -f "$ENV_FILE" ]; then
  echo "error: $ENV_FILE not found (run from the repo root, or set ENV_FILE=path/to/.env.prod)" >&2
  exit 1
fi

# shellcheck disable=SC1090
set -a; source "$ENV_FILE"; set +a

: "${POSTGRES_USER:?POSTGRES_USER missing from $ENV_FILE}"
: "${POSTGRES_DB:?POSTGRES_DB missing from $ENV_FILE}"

mkdir -p backups
OUT="backups/cineorya_$(date +%Y%m%d_%H%M%S).sql"

docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T postgres \
  pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" > "$OUT"

echo "Backup written to $OUT ($(du -h "$OUT" | cut -f1))"
