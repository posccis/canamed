#!/usr/bin/env bash
# =============================================================================
# CANA MED MULHER — Script de Rollback Rapido de Release
# =============================================================================
# Uso: ./rollback.sh [TAG_ALVO]
# Se TAG_ALVO nao for informada, utiliza a tag salva em /opt/canamed/.previous_image_tag

set -euo pipefail

DEPLOY_DIR="${VPS_DEPLOY_PATH:-/opt/canamed}"
COMPOSE_FILE="${DEPLOY_DIR}/docker-compose.prod.yml"
ENV_FILE="${DEPLOY_DIR}/.env"
TARGET_TAG="${1:-}"

if [ -z "${TARGET_TAG}" ]; then
  if [ -f "${DEPLOY_DIR}/.previous_image_tag" ]; then
    TARGET_TAG=$(cat "${DEPLOY_DIR}/.previous_image_tag")
  else
    echo "[ERRO] Nenhuma tag informada e .previous_image_tag nao existe." >&2
    exit 1
  fi
fi

echo "[ROLLBACK] Revertendo aplicacao para a tag: ${TARGET_TAG}..."
sed -i "s|^IMAGE_TAG=.*|IMAGE_TAG=${TARGET_TAG}|" "${ENV_FILE}"

docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" pull backend web
docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" up -d backend web

for i in $(seq 1 25); do
  API_HEALTH=$(docker inspect --format='{{.State.Health.Status}}' canamed-api 2>/dev/null || echo "starting")
  WEB_HEALTH=$(docker inspect --format='{{.State.Health.Status}}' canamed-web 2>/dev/null || echo "starting")
  if [ "${API_HEALTH}" = "healthy" ] && [ "${WEB_HEALTH}" = "healthy" ]; then
    echo "${TARGET_TAG}" > "${DEPLOY_DIR}/.current_image_tag"
    echo "[ROLLBACK] Rollback para ${TARGET_TAG} concluido com sucesso!"
    docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" ps
    exit 0
  fi
  sleep 2
done

echo "[ERRO] Health check pos-rollback falhou." >&2
exit 1
