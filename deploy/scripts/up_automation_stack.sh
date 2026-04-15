#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f automation.env ]]; then
  echo "ERROR: deploy/automation.env nao encontrado."
  echo "Crie com: cp automation.env.fillme automation.env"
  exit 1
fi

echo "[1/3] Subindo stack de automacao (n8n + Evolution API)..."
docker compose --env-file automation.env -f docker-compose.automation.yml up -d

echo "[2/3] Recarregando Caddy com novas rotas..."
docker compose -f docker-compose.yml up -d caddy

echo "[3/3] Status da stack de automacao:"
docker compose --env-file automation.env -f docker-compose.automation.yml ps

echo "OK. URLs esperadas:"
echo "  - https://n8n.taskdun.com.br"
echo "  - https://wa.taskdun.com.br"
