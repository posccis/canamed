#!/usr/bin/env bash
# =============================================================================
# CANA MED MULHER — Ativacao de HTTPS (Let's Encrypt Certbot) e Renovacao Automatica
# =============================================================================
# Uso: ./enable-https.sh <DOMINIO> <EMAIL_ADMIN>

set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
DEPLOY_DIR="${VPS_DEPLOY_PATH:-/opt/canamed}"

if [ -z "${DOMAIN}" ] || [ -z "${EMAIL}" ]; then
  echo "Uso: $0 <dominio> <email>" >&2
  echo "Exemplo: $0 app.canamed.com.br infra@canamed.com.br" >&2
  exit 1
fi

echo "[HTTPS] 1/4 Instalando Certbot no host Debian 13..."
sudo DEBIAN_FRONTEND=noninteractive apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y certbot

echo "[HTTPS] 2/4 Solicitando certificado Let's Encrypt via webroot (/opt/canamed/nginx/certbot-www)..."
sudo certbot certonly \
  --webroot \
  -w "${DEPLOY_DIR}/nginx/certbot-www" \
  -d "${DOMAIN}" \
  --email "${EMAIL}" \
  --agree-tos \
  --non-interactive

echo "[HTTPS] 3/4 Copiando certificados para ${DEPLOY_DIR}/nginx/certs/live/${DOMAIN} e ativando configuracao SSL..."
sudo mkdir -p "${DEPLOY_DIR}/nginx/certs/live/${DOMAIN}"
sudo cp -L "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" "${DEPLOY_DIR}/nginx/certs/live/${DOMAIN}/fullchain.pem"
sudo cp -L "/etc/letsencrypt/live/${DOMAIN}/privkey.pem" "${DEPLOY_DIR}/nginx/certs/live/${DOMAIN}/privkey.pem"
sudo chown -R victo:docker "${DEPLOY_DIR}/nginx/certs"
sudo chmod -R 750 "${DEPLOY_DIR}/nginx/certs"

sed "s/__DOMAIN__/${DOMAIN}/g" "${DEPLOY_DIR}/nginx/default-ssl.conf.template" > "${DEPLOY_DIR}/nginx/default.conf"
docker cp "${DEPLOY_DIR}/nginx/default.conf" canamed-web:/etc/nginx/conf.d/default.conf
docker exec canamed-web nginx -t
docker exec canamed-web nginx -s reload

echo "[HTTPS] 4/4 Configurando hook de renovacao automatica do Certbot..."
sudo mkdir -p /etc/letsencrypt/renewal-hooks/deploy
cat << EOF | sudo tee /etc/letsencrypt/renewal-hooks/deploy/canamed-reload.sh >/dev/null
#!/usr/bin/env bash
set -e
cp -L "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" "${DEPLOY_DIR}/nginx/certs/live/${DOMAIN}/fullchain.pem"
cp -L "/etc/letsencrypt/live/${DOMAIN}/privkey.pem" "${DEPLOY_DIR}/nginx/certs/live/${DOMAIN}/privkey.pem"
chown -R victo:docker "${DEPLOY_DIR}/nginx/certs"
docker exec canamed-web nginx -s reload
EOF
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/canamed-reload.sh

echo "[HTTPS] HTTPS ativado com sucesso para https://${DOMAIN}!"
