#!/usr/bin/env bash
# Restores a PostgreSQL dump produced by scripts/backup-db.sh.
#
# Usage (from the repo root, on the server):
#   ./scripts/restore-db.sh backups/cineorya_20261025_120000.sql
#
# DESTRUCTIVE: this restores into the existing database, overwriting rows
# that collide with the dump. Only run this deliberately (e.g. disaster
# recovery, or rolling back a bad migration after restoring from a known-
# good backup) — never as a routine step.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ $# -ne 1 ]; then
  echo "usage: $0 <path-to-backup.sql>" >&2
  exit 1
fi
DUMP="$1"
if [ ! -f "$DUMP" ]; then
  echo "error: $DUMP not found" >&2
  exit 1
fi

ENV_FILE="${ENV_FILE:-.env.prod}"
if [ ! -f "$ENV_FILE" ]; then
  echo "error: $ENV_FILE not found (run from the repo root, or set ENV_FILE=path/to/.env.prod)" >&2
  exit 1
fi

# shellcheck disable=SC1090
set -a; source "$ENV_FILE"; set +a

: "${POSTGRES_USER:?POSTGRES_USER missing from $ENV_FILE}"
: "${POSTGRES_DB:?POSTGRES_DB missing from $ENV_FILE}"

echo "About to restore $DUMP into database '$POSTGRES_DB'. This may overwrite existing data."
read -r -p "Type 'yes' to continue: " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
  echo "Aborted."
  exit 1
fi

docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T postgres \
  psql -U "$POSTGRES_USER" "$POSTGRES_DB" < "$DUMP"

echo "Restore complete."
