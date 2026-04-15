#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f chatwoot.env ]]; then
  echo "ERROR: deploy/chatwoot.env not found. Create it from chatwoot.env.fillme first."
  exit 1
fi

CHAT_CMD="docker compose --env-file chatwoot.env -f docker-compose.chatwoot.yml"
CHAT_MANAGED_CMD="docker compose --env-file chatwoot.env -f docker-compose.chatwoot.yml -f docker-compose.chatwoot.managed-db.yml"

get_env_value() {
  local key="$1"
  local file="$2"
  grep -E "^${key}=" "$file" | head -n1 | cut -d= -f2- || true
}

DB_HOST="$(get_env_value CHATWOOT_POSTGRES_HOST chatwoot.env)"
DB_PORT="$(get_env_value CHATWOOT_POSTGRES_PORT chatwoot.env)"
DB_USER="$(get_env_value CHATWOOT_POSTGRES_USER chatwoot.env)"
DB_PASS="$(get_env_value CHATWOOT_POSTGRES_PASSWORD chatwoot.env)"
DB_NAME="$(get_env_value CHATWOOT_POSTGRES_DB chatwoot.env)"

DB_PORT="${DB_PORT:-25060}"
DB_NAME="${DB_NAME:-chatwoot}"

if [[ -z "$DB_HOST" || -z "$DB_USER" || -z "$DB_PASS" ]]; then
  echo "ERROR: Missing managed DB vars in chatwoot.env."
  echo "Required: CHATWOOT_POSTGRES_HOST, CHATWOOT_POSTGRES_USER, CHATWOOT_POSTGRES_PASSWORD"
  exit 1
fi

TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$ROOT_DIR/backups/chatwoot-$TIMESTAMP"
mkdir -p "$BACKUP_DIR"
DUMP_FILE="$BACKUP_DIR/chatwoot.sql"

echo "[1/8] Starting local Chatwoot DB for dump..."
$CHAT_CMD up -d chatwoot-postgres >/dev/null

echo "[2/8] Dumping local Chatwoot DB..."
$CHAT_CMD exec -T chatwoot-postgres pg_dump \
  -U chatwoot \
  -d chatwoot \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges > "$DUMP_FILE"

echo "[3/8] Testing managed DB connectivity..."
docker run --rm \
  -e PGHOST="$DB_HOST" \
  -e PGPORT="$DB_PORT" \
  -e PGUSER="$DB_USER" \
  -e PGPASSWORD="$DB_PASS" \
  -e PGDATABASE="$DB_NAME" \
  postgres:16-alpine \
  psql -c "select current_database(), current_user;"

echo "[4/8] Ensuring vector extension (if allowed)..."
docker run --rm \
  -e PGHOST="$DB_HOST" \
  -e PGPORT="$DB_PORT" \
  -e PGUSER="$DB_USER" \
  -e PGPASSWORD="$DB_PASS" \
  -e PGDATABASE="$DB_NAME" \
  postgres:16-alpine \
  psql -c "create extension if not exists vector;" || true

echo "[5/8] Restoring dump into managed DB..."
docker run --rm -i \
  -e PGHOST="$DB_HOST" \
  -e PGPORT="$DB_PORT" \
  -e PGUSER="$DB_USER" \
  -e PGPASSWORD="$DB_PASS" \
  -e PGDATABASE="$DB_NAME" \
  postgres:16-alpine \
  psql -v ON_ERROR_STOP=1 < "$DUMP_FILE"

echo "[6/8] Running Chatwoot migrations on managed DB..."
$CHAT_MANAGED_CMD run --rm chatwoot-rails bundle exec rails db:chatwoot_prepare

echo "[7/8] Starting Chatwoot services with managed DB override..."
$CHAT_MANAGED_CMD up -d chatwoot-redis chatwoot-rails chatwoot-sidekiq

echo "[8/8] Stopping local Chatwoot Postgres and reloading main caddy..."
$CHAT_CMD stop chatwoot-postgres || true
docker compose -f docker-compose.yml restart caddy >/dev/null || true

echo "Migration finished."
echo "Backup folder: $BACKUP_DIR"
echo
echo "Next checks:"
echo "  $CHAT_MANAGED_CMD ps"
echo "  curl -s -o /dev/null -w \"tasktalk=%{http_code}\n\" https://tasktalk.taskdun.com.br"

