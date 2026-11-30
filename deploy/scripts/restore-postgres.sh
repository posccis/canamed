#!/usr/bin/env bash
# =============================================================================
# CANA MED MULHER — Script de Restauracao Controlada do PostgreSQL
# =============================================================================
# Uso: ./restore-postgres.sh /opt/canamed/backups/canamed_canamed_prod_YYYYMMDDTHHMMSSZ_label.dump

set -euo pipefail

DEPLOY_DIR="${VPS_DEPLOY_PATH:-/opt/canamed}"
COMPOSE_FILE="${DEPLOY_DIR}/docker-compose.prod.yml"
ENV_FILE="${DEPLOY_DIR}/.env"
DUMP_FILE="${1:-}"

if [ -z "${DUMP_FILE}" ] || [ ! -f "${DUMP_FILE}" ]; then
  echo "Uso: $0 <caminho-do-arquivo.dump>" >&2
  exit 1
fi

if [ -f "${DUMP_FILE}.sha256" ]; then
  echo "[RESTORE] Verificando integridade SHA-256 do arquivo de backup..."
  sha256sum -c "${DUMP_FILE}.sha256"
fi

set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

echo "[RESTORE] 1/4 Gerando snapshot de seguranca do estado atual antes da restauracao..."
"${DEPLOY_DIR}/scripts/backup-postgres.sh" "pre-restore-safety"

echo "[RESTORE] 2/4 Pausando temporariamente o container canamed-api para evitar conexoes concorrentes..."
docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" stop backend

echo "[RESTORE] 3/4 Restaurando banco de dados ${POSTGRES_DB} a partir de ${DUMP_FILE}..."
docker exec -i canamed-postgres pg_restore \
  -U "${POSTGRES_USER}" \
  -d "${POSTGRES_DB}" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  --single-transaction < "${DUMP_FILE}"

echo "[RESTORE] 4/4 Reiniciando canamed-api e validando prontidao..."
docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" start backend

sleep 5
curl -fsS http://127.0.0.1:80/api/v1/health/ready >/dev/null
echo "[RESTORE] Restauracao concluida e validada com sucesso!"
