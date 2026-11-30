# Guia de Diagnóstico e Troubleshooting — Cana Med Mulher

## 1. Comandos Rápidos de Inspeção na VPS

```bash
# Verificar status e saúde (healthy/unhealthy) dos 3 containers
docker compose --env-file /opt/canamed/.env -f /opt/canamed/docker-compose.prod.yml ps

# Verificar consumo de CPU e Memória RAM em tempo real na e2-micro
docker stats --no-stream
free -h

# Verificar uso de disco e volumes
df -h /
docker system df

# Testar endpoints de saúde localmente
curl -i http://127.0.0.1:80/healthz
curl -i http://127.0.0.1:80/api/v1/health/live
curl -i http://127.0.0.1:80/api/v1/health/ready
```

---

## 2. Inspeção de Logs

- **Backend API (.NET 10 — Logs estruturados em JSON):**
  ```bash
  docker logs --tail 100 canamed-api
  ```
- **Nginx Reverse Proxy & Frontend (`canamed-web`):**
  ```bash
  docker logs --tail 100 canamed-web
  ```
- **PostgreSQL 17 (`canamed-postgres`):**
  ```bash
  docker logs --tail 100 canamed-postgres
  ```

---

## 3. Problemas Comuns e Soluções

### 3.1. `canamed-api` não inicia com erro `Configuração ausente: ConnectionStrings:Canamed`
- **Causa:** `StartupRequirements.EnsureSatisfied()` bloqueia o boot caso a connection string esteja vazia.
- **Solução:** Verifique se `/opt/canamed/.env` contém `POSTGRES_DB`, `POSTGRES_USER` e `POSTGRES_PASSWORD` preenchidos e se o comando `docker compose` foi invocado com `--env-file /opt/canamed/.env`.

### 3.2. Pressão de Memória RAM na `e2-micro` (`OOMKilled` ou lentidão)
- **Diagnóstico:** Execute `free -h` e `ps aux --sort=-%mem | head -n 10`.
- **Causa comum:** O agente de telemetria do Google Cloud (`google-cloud-ops-agent` / `otelopscol` + `fluent-bit`) consome ~110 MB de RAM na VM.
- **Solução imediata:**
  - Verifique se o swap de 1 GB está ativo (`sudo /sbin/swapon --show`).
  - Se o Cloud Monitoring avançado não for necessário, desative o coletor pesado do GCP para liberar ~110 MB de RAM física:
    ```bash
    sudo systemctl disable --now google-cloud-ops-agent
    ```

### 3.3. Espaço em Disco Baixo no Disco de 10 GB (`/dev/sda1`)
- **Diagnóstico:** `df -h /` e `docker system df`.
- **Solução (Segura — SEM remover volumes!):**
  ```bash
  # Remove apenas imagens antigas não utilizadas por nenhum container ativo
  docker image prune -a -f
  # Limpa cache do apt
  sudo apt-get clean
  ```
  *(Nunca adicione `--volumes` ao `docker system prune`).*

### 3.4. Erro `403 Forbidden` ou falha de Cookie/CORS no Login
- **Causa:** A origem acessada pelo navegador (IP ou domínio) não consta em `CORS_ALLOWED_ORIGINS` no `/opt/canamed/.env`.
- **Solução:** Atualize `CORS_ALLOWED_ORIGINS` em `/opt/canamed/.env` e recrie o container `backend`:
  ```bash
  docker compose --env-file /opt/canamed/.env -f /opt/canamed/docker-compose.prod.yml up -d backend
  ```
