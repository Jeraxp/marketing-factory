#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f typebot.env ]]; then
  echo "ERROR: deploy/typebot.env not found. Create it from typebot.env.fillme first."
  exit 1
fi

MANAGED_DATABASE_URL="${TYPEBOT_MANAGED_DATABASE_URL:-}"
if [[ $# -gt 0 ]]; then
  MANAGED_DATABASE_URL="$1"
fi

if [[ -z "$MANAGED_DATABASE_URL" ]]; then
  MANAGED_DATABASE_URL="$(grep -E '^DATABASE_URL=' typebot.env | head -n1 | cut -d= -f2- || true)"
fi

if [[ -z "$MANAGED_DATABASE_URL" ]]; then
  echo "ERROR: Managed DATABASE_URL is empty."
  echo "Set TYPEBOT_MANAGED_DATABASE_URL or pass URL as first arg."
  exit 1
fi

if [[ "$MANAGED_DATABASE_URL" == *"@typebot-db:"* ]] || [[ "$MANAGED_DATABASE_URL" == *"@typebot-db/"* ]]; then
  echo "ERROR: DATABASE_URL still points to local typebot-db."
  echo "Use a managed Postgres URL (DigitalOcean)."
  exit 1
fi

TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$ROOT_DIR/backups/typebot-$TIMESTAMP"
mkdir -p "$BACKUP_DIR"
DUMP_FILE="$BACKUP_DIR/typebot.sql"

echo "[1/6] Starting local typebot-db for dump..."
docker compose up -d typebot-db >/dev/null

echo "[2/6] Dumping local typebot DB..."
docker compose exec -T typebot-db pg_dump \
  -U typebot \
  -d typebot \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges > "$DUMP_FILE"

echo "[3/6] Testing managed DB connectivity..."
docker run --rm postgres:16-alpine sh -lc \
  "PGCONNECT_TIMEOUT=10 psql \"$MANAGED_DATABASE_URL\" -c \"select current_database(), current_user;\""

echo "[4/6] Restoring dump into managed DB..."
docker run --rm -i postgres:16-alpine sh -lc \
  "psql \"$MANAGED_DATABASE_URL\" -v ON_ERROR_STOP=1" < "$DUMP_FILE"

echo "[5/6] Updating typebot.env DATABASE_URL..."
cp typebot.env "$BACKUP_DIR/typebot.env.before"
awk -v url="$MANAGED_DATABASE_URL" '
BEGIN { updated=0 }
$0 ~ /^DATABASE_URL=/ { print "DATABASE_URL=" url; updated=1; next }
{ print }
END { if (updated==0) print "DATABASE_URL=" url }
' typebot.env > typebot.env.tmp
mv typebot.env.tmp typebot.env

echo "[6/6] Restarting Typebot with managed DB override..."
docker compose \
  -f docker-compose.yml \
  -f docker-compose.typebot.managed-db.yml \
  up -d minio minio-init typebot-builder typebot-viewer

echo "Migration finished."
echo "Backup folder: $BACKUP_DIR"
echo
echo "Next checks:"
echo "  curl -s -o /dev/null -w \"typebot_builder=%{http_code}\n\" https://typebot.taskdun.com.br"
echo "  curl -s -o /dev/null -w \"typebot_viewer=%{http_code}\n\" https://bot.taskdun.com.br"

