#!/usr/bin/env bash
set -euo pipefail

BASE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DOMAIN="mail.taskdun.com.br"

SRC_DIR="/data/caddy/certificates/acme-v02.api.letsencrypt.org-directory/${DOMAIN}"
SRC_CERT="${SRC_DIR}/${DOMAIN}.crt"
SRC_KEY="${SRC_DIR}/${DOMAIN}.key"

DST_CERT="${BASE_DIR}/mailserver/config/ssl/${DOMAIN}-cert.pem"
DST_KEY="${BASE_DIR}/mailserver/config/ssl/${DOMAIN}-key.pem"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

docker exec taskdun-caddy-1 sh -lc "test -f '${SRC_CERT}' -a -f '${SRC_KEY}'"
docker exec taskdun-caddy-1 sh -lc "cat '${SRC_CERT}'" > "${TMP_DIR}/cert.pem"
docker exec taskdun-caddy-1 sh -lc "cat '${SRC_KEY}'" > "${TMP_DIR}/key.pem"

UPDATED=0

if [ ! -f "${DST_CERT}" ] || ! cmp -s "${TMP_DIR}/cert.pem" "${DST_CERT}"; then
  install -m 0644 "${TMP_DIR}/cert.pem" "${DST_CERT}"
  UPDATED=1
fi

if [ ! -f "${DST_KEY}" ] || ! cmp -s "${TMP_DIR}/key.pem" "${DST_KEY}"; then
  install -m 0600 "${TMP_DIR}/key.pem" "${DST_KEY}"
  UPDATED=1
fi

if [ "${UPDATED}" -eq 1 ]; then
  docker restart taskdun-mailserver-1 >/dev/null
  echo "$(date -Is) mail cert updated and mailserver restarted"
else
  echo "$(date -Is) mail cert unchanged"
fi
