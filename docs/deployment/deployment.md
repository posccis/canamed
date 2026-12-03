# Guia de Deploy e HTTPS — Cana Med Mulher

## 1. Fluxo Único de Deploy (GitHub Actions)

Por determinação arquitetural, **o GitHub Actions é o único responsável pelos deploys em produção**. A VPS (`e2-micro`, 1 GB RAM) nunca executa `dotnet build`, `npm install` ou `docker build`.

### Como Acionar um Deploy
1. **Automático (Contínuo):** Qualquer `git push origin main` (ou merge de Pull Request na branch `main`) dispara o workflow [`.github/workflows/ci-cd.yml`](../../.github/workflows/ci-cd.yml).
2. **Manual (`workflow_dispatch`):** Na aba **Actions** do GitHub, selecione **CI/CD — Build, Test, Publish GHCR & Deploy VPS** -> **Run workflow** (permite reimplantar o commit atual ou informar uma tag específica como `sha-4796dab`).

### Etapas Executadas Automaticamente pelo Pipeline
1. **Job `test-and-validate`:**
   - Restaura e compila `Canamed.sln` em `Release` (.NET 10).
   - Executa todos os testes automatizados do backend (`dotnet test`).
   - Instala dependências do frontend (`npm ci`), executa a suíte Vitest (`npm test`) e valida a compilação TypeScript + Vite (`npm run build`).
   - *Se qualquer teste falhar, o pipeline é interrompido imediatamente e nenhuma imagem é publicada.*
2. **Job `build-and-push-ghcr`:**
   - Constrói a imagem multi-stage do backend ([`backend/Dockerfile`](../../backend/Dockerfile)), gerando também o script idempotente `/app/migrations.sql`.
   - Constrói a imagem multi-stage do frontend + Nginx ([`frontend/Dockerfile`](../../frontend/Dockerfile)).
   - Publica ambas no GitHub Container Registry (`ghcr.io/<owner>/canamed-api` e `ghcr.io/<owner>/canamed-web`) com as tags `latest`, `sha-<curto>` e `<full-sha>`.
3. **Job `deploy-vps`:**
   - Conecta via SSH na VPS utilizando a chave exclusiva `VPS_SSH_KEY`.
   - Sincroniza `deploy/docker-compose.prod.yml` e `deploy/scripts/*.sh` para `/opt/canamed`.
   - Executa `/opt/canamed/scripts/deploy.sh`:
     1. Faz `docker compose pull` das imagens recém-publicadas.
     2. Garante que `canamed-postgres` está ativo e saudável (`healthy`).
     3. Executa backup preventivo do banco (`pre-deploy-<tag>`) caso já existam tabelas.
     4. Aplica `/app/migrations.sql` em transação atômica (`psql --single-transaction -v ON_ERROR_STOP=1`).
     5. Atualiza `canamed-api` e `canamed-web` (`docker compose up -d --remove-orphans backend web`).
     6. Valida os health checks dos 3 containers e testa `GET /healthz`, `GET /api/v1/health/live` e `GET /api/v1/health/ready`.
     7. Remove imagens órfãs (`docker image prune -f`) e encerra a sessão do GHCR (`docker logout ghcr.io`).

---

## 2. Configuração de Domínio e Ativação de HTTPS (Let's Encrypt)

Atualmente a instância responde pelo IP externo `34.66.49.106` em HTTP (`:80`), com toda a estrutura de TLS/Certbot já preparada em `/opt/canamed/nginx/`.

Assim que o registro DNS `A` do domínio (ex.: `app.canamed.com.br`) estiver apontando para `34.66.49.106`:

1. Acesse a VPS via SSH:
   ```bash
   gcloud compute ssh canamed-mulher-server --zone=us-central1-a
   ```
2. Adicione o domínio em `CORS_ALLOWED_ORIGINS` no arquivo `/opt/canamed/.env`:
   ```env
   CORS_ALLOWED_ORIGINS=https://app.canamed.com.br
   ```
3. Execute o script automatizado de ativação de HTTPS e renovação Let's Encrypt:
   ```bash
   /opt/canamed/scripts/enable-https.sh app.canamed.com.br seu-email@dominio.com.br
   ```
   O script:
   - Emite o certificado oficial Let's Encrypt via webroot (`/opt/canamed/nginx/certbot-www`);
   - Ativa o template [`default-ssl.conf.template`](../../deploy/nginx/conf.d/default-ssl.conf.template) com redirecionamento `301` de HTTP para HTTPS, TLS 1.2/1.3 e cabeçalho HSTS;
   - Configura o hook automático de renovação em `/etc/letsencrypt/renewal-hooks/deploy/canamed-reload.sh`.
