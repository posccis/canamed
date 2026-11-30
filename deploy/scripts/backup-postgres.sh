#!/usr/bin/env bash
# =============================================================================
# CANA MED MULHER — Script de Backup Automatizado do PostgreSQL (LGPD & Continuidade)
# =============================================================================

set -euo pipefail

DEPLOY_DIR="${VPS_DEPLOY_PATH:-/opt/canamed}"
ENV_FILE="${DEPLOY_DIR}/.env"
BACKUP_DIR="${DEPLOY_DIR}/backups"
LABEL="${1:-scheduled}"
TIMESTAMP=$(date -u +"%Y%m%dT%H%M%SZ")

if [ ! -f "${ENV_FILE}" ]; then
  echo "[ERRO] Arquivo ${ENV_FILE} nao encontrado." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

BACKUP_FILE="${BACKUP_DIR}/canamed_${POSTGRES_DB}_${TIMESTAMP}_${LABEL}.dump"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"

echo "[BACKUP] Gerando dump consistente (formato custom comprimido) de ${POSTGRES_DB}..."
docker exec canamed-postgres pg_dump \
  -U "${POSTGRES_USER}" \
  -d "${POSTGRES_DB}" \
  -Fc \
  --no-owner \
  --no-acl > "${BACKUP_FILE}"

chmod 600 "${BACKUP_FILE}"
sha256sum "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
chmod 600 "${CHECKSUM_FILE}"

# Valida integridade da lista de objetos do dump gerado
docker exec -i canamed-postgres pg_restore --list < "${BACKUP_FILE}" >/dev/null

SIZE_HUMAN=$(du -h "${BACKUP_FILE}" | cut -f1)
echo "[BACKUP] Backup concluido e validado: ${BACKUP_FILE} (${SIZE_HUMAN})"

# Politica de retencao para proteger o disco da e2-micro (padrao: 14 dias)
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
find "${BACKUP_DIR}" -type f -name "canamed_*.dump*" -mtime +"${RETENTION_DAYS}" -delete
