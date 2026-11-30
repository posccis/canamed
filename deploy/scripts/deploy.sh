#!/usr/bin/env bash
# =============================================================================
# CANA MED MULHER — Script de Deploy Automatizado na VPS (chamado pelo GitHub Actions)
# =============================================================================
# Regras estritas:
# - NUNCA executa builds na VPS.
# - NUNCA executa docker compose down -v (preserva volumes persistentes).
# - Faz backup preventivo do banco antes de aplicar migrations.
# - Aplica migrations idempotentes em transacao unica no PostgreSQL.
# - Valida healthchecks de todos os containers antes de concluir.

set -euo pipefail

DEPLOY_DIR="${VPS_DEPLOY_PATH:-/opt/canamed}"
COMPOSE_FILE="${DEPLOY_DIR}/docker-compose.prod.yml"
ENV_FILE="${DEPLOY_DIR}/.env"
NEW_TAG="${1:-latest}"
GHCR_PREFIX="${2:-}"

echo "[DEPLOY] Iniciando deploy do Cana Med Mulher em ${DEPLOY_DIR} (tag: ${NEW_TAG})..."

if [ ! -f "${ENV_FILE}" ]; then
  echo "[ERRO] Arquivo ${ENV_FILE} nao encontrado na VPS." >&2
  exit 1
fi

chmod 600 "${ENV_FILE}"
cd "${DEPLOY_DIR}"

# Salva a tag atual para permitir rollback imediato se necessario
CURRENT_TAG=$(grep -E '^IMAGE_TAG=' "${ENV_FILE}" | cut -d'=' -f2- || echo "latest")
if [ -n "${CURRENT_TAG}" ] && [ "${CURRENT_TAG}" != "${NEW_TAG}" ]; then
  echo "${CURRENT_TAG}" > "${DEPLOY_DIR}/.previous_image_tag"
fi

# Atualiza IMAGE_TAG e opcionalmente GHCR_IMAGE_PREFIX no .env
sed -i "s|^IMAGE_TAG=.*|IMAGE_TAG=${NEW_TAG}|" "${ENV_FILE}"
if [ -n "${GHCR_PREFIX}" ]; then
  if grep -q '^GHCR_IMAGE_PREFIX=' "${ENV_FILE}"; then
    sed -i "s|^GHCR_IMAGE_PREFIX=.*|GHCR_IMAGE_PREFIX=${GHCR_PREFIX}|" "${ENV_FILE}"
  else
    echo "GHCR_IMAGE_PREFIX=${GHCR_PREFIX}" >> "${ENV_FILE}"
  fi
fi

# Carrega variaveis (sem exibir valores no log)
set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

echo "[DEPLOY] 1/6 Baixando imagens pre-compiladas do GHCR..."
docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" pull

echo "[DEPLOY] 2/6 Garantindo que o PostgreSQL esta ativo e saudavel..."
docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" up -d postgres

for i in $(seq 1 30); do
  STATUS=$(docker inspect --format='{{.State.Health.Status}}' canamed-postgres 2>/dev/null || echo "starting")
  if [ "${STATUS}" = "healthy" ]; then
    echo "[DEPLOY] PostgreSQL saudavel."
    break
  fi
  if [ "${i}" -eq 30 ]; then
    echo "[ERRO] Timeout aguardando PostgreSQL ficar saudavel." >&2
    exit 1
  fi
  sleep 2
done

# Backup preventivo caso o banco ja possua tabelas
HAS_TABLES=$(docker exec canamed-postgres psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -tAc "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';" 2>/dev/null || echo "0")
if [ "${HAS_TABLES:-0}" -gt 0 ] && [ -x "${DEPLOY_DIR}/scripts/backup-postgres.sh" ]; then
  echo "[DEPLOY] 3/6 Executando backup preventivo antes das migrations..."
  "${DEPLOY_DIR}/scripts/backup-postgres.sh" "pre-deploy-${NEW_TAG}"
else
  echo "[DEPLOY] 3/6 Banco inicial vazio — prosseguindo para migrations iniciais."
fi

echo "[DEPLOY] 4/6 Aplicando migrations EF Core de forma controlada e transacional..."
BACKEND_IMAGE="${GHCR_IMAGE_PREFIX:-ghcr.io/posccis}/canamed-api:${IMAGE_TAG}"
docker run --rm --entrypoint cat "${BACKEND_IMAGE}" /app/migrations.sql \
  | docker exec -i canamed-postgres psql -v ON_ERROR_STOP=1 --single-transaction -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" >/dev/null
echo "[DEPLOY] Migrations verificadas/aplicadas com sucesso."

echo "[DEPLOY] 5/6 Atualizando containers backend e web (Nginx)..."
docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" up -d --remove-orphans backend web

echo "[DEPLOY] 6/6 Validando health checks da aplicacao..."
for i in $(seq 1 30); do
  API_HEALTH=$(docker inspect --format='{{.State.Health.Status}}' canamed-api 2>/dev/null || echo "starting")
  WEB_HEALTH=$(docker inspect --format='{{.State.Health.Status}}' canamed-web 2>/dev/null || echo "starting")
  if [ "${API_HEALTH}" = "healthy" ] && [ "${WEB_HEALTH}" = "healthy" ]; then
    echo "[DEPLOY] Containers canamed-api e canamed-web saudaveis!"
    break
  fi
  if [ "${i}" -eq 30 ]; then
    echo "[ERRO] Health check falhou (api=${API_HEALTH}, web=${WEB_HEALTH}). Verifique os logs." >&2
    docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" ps
    exit 1
  fi
  sleep 2
done

# Verificacao final via HTTP local no Nginx
curl -fsS http://127.0.0.1:80/healthz >/dev/null
curl -fsS http://127.0.0.1:80/api/v1/health/live >/dev/null
curl -fsS http://127.0.0.1:80/api/v1/health/ready >/dev/null

echo "${NEW_TAG}" > "${DEPLOY_DIR}/.current_image_tag"

# Limpeza segura apenas de imagens orfas (dangling) para preservar disco de 10 GB da e2-micro
docker image prune -f >/dev/null 2>&1 || true

echo "[DEPLOY] Deploy concluido com sucesso! Tag ativa: ${NEW_TAG}"
docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" ps
