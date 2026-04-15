#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
WORK_DIR="$ROOT_DIR/backups/full-$TIMESTAMP"
VOL_DIR="$WORK_DIR/volumes"
DB_DIR="$WORK_DIR/db"
mkdir -p "$VOL_DIR" "$DB_DIR"

SPACES_REGION="${SPACES_REGION:-}"
SPACES_BUCKET="${SPACES_BUCKET:-}"
SPACES_KEY="${SPACES_KEY:-}"
SPACES_SECRET="${SPACES_SECRET:-}"
SPACES_PREFIX="${SPACES_PREFIX:-taskdun-backups}"

backup_volume() {
  local volume_name="$1"
  local out_name="$2"
  if docker volume inspect "$volume_name" >/dev/null 2>&1; then
    echo "Backing up volume: $volume_name"
    docker run --rm \
      -v "${volume_name}:/from:ro" \
      -v "${VOL_DIR}:/to" \
      alpine:3.20 \
      sh -lc "cd /from && tar -czf /to/${out_name} ."
  else
    echo "Skipping missing volume: $volume_name"
  fi
}

echo "[1/5] Backing up docker volumes..."
backup_volume taskdun_backend_data backend_data.tar.gz
backup_volume taskdun_backend_results backend_results.tar.gz
backup_volume taskdun_minio_data minio_data.tar.gz
backup_volume taskdun_chatwoot_storage_data chatwoot_storage_data.tar.gz
backup_volume taskdun_n8n_data n8n_data.tar.gz
backup_volume taskdun_evolution_instances_data evolution_instances_data.tar.gz
backup_volume taskdun_evolution_postgres_data evolution_postgres_data.tar.gz
backup_volume taskdun_evolution_redis_data evolution_redis_data.tar.gz

echo "[2/5] Dumping local databases (if running)..."
if docker compose ps typebot-db >/dev/null 2>&1; then
  docker compose up -d typebot-db >/dev/null
  docker compose exec -T typebot-db pg_dump \
    -U typebot \
    -d typebot \
    --clean \
    --if-exists \
    --no-owner \
    --no-privileges > "$DB_DIR/typebot.sql" || true
fi

if [[ -f chatwoot.env ]]; then
  CHAT_CMD="docker compose --env-file chatwoot.env -f docker-compose.chatwoot.yml"
  $CHAT_CMD up -d chatwoot-postgres >/dev/null || true
  $CHAT_CMD exec -T chatwoot-postgres pg_dump \
    -U chatwoot \
    -d chatwoot \
    --clean \
    --if-exists \
    --no-owner \
    --no-privileges > "$DB_DIR/chatwoot.sql" || true
fi

if [[ -f automation.env && -f docker-compose.automation.yml ]]; then
  AUTO_CMD="docker compose --env-file automation.env -f docker-compose.automation.yml"
  $AUTO_CMD up -d evolution-postgres >/dev/null || true
  $AUTO_CMD exec -T evolution-postgres sh -lc \
    'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-privileges' \
    > "$DB_DIR/evolution.sql" || true
fi

echo "[3/5] Creating checksums..."
(cd "$WORK_DIR" && find . -type f -print0 | xargs -0 sha256sum > manifest.sha256)

ARCHIVE_PATH="$ROOT_DIR/backups/taskdun-backup-$TIMESTAMP.tar.gz"
echo "[4/5] Packing final archive: $ARCHIVE_PATH"
tar -C "$ROOT_DIR/backups" -czf "$ARCHIVE_PATH" "full-$TIMESTAMP"

echo "[5/5] Uploading to Spaces (if credentials are set)..."
if [[ -n "$SPACES_REGION" && -n "$SPACES_BUCKET" && -n "$SPACES_KEY" && -n "$SPACES_SECRET" ]]; then
  docker run --rm \
    -e AWS_ACCESS_KEY_ID="$SPACES_KEY" \
    -e AWS_SECRET_ACCESS_KEY="$SPACES_SECRET" \
    -e AWS_DEFAULT_REGION="$SPACES_REGION" \
    -v "$ROOT_DIR/backups:/backups" \
    amazon/aws-cli:2.17.52 \
    s3 cp "/backups/$(basename "$ARCHIVE_PATH")" "s3://${SPACES_BUCKET}/${SPACES_PREFIX}/$(basename "$ARCHIVE_PATH")" \
    --endpoint-url "https://${SPACES_REGION}.digitaloceanspaces.com"
  echo "Spaces upload completed."
else
  echo "Spaces credentials not set. Local backup generated only."
fi

echo "Done."
echo "Archive: $ARCHIVE_PATH"
