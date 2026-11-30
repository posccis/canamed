# Arquitetura de Deploy e Produção — Cana Med Mulher

## 1. Visão Geral Arquitetural

A infraestrutura de produção do **Cana Med Mulher** opera sob o princípio de **Imutabilidade de Artefatos e Zero-Build na VPS**. Todo o esforço computacional pesado (compilação C# / .NET 10, geração do script idempotente de migrations EF Core, checagem de tipos TypeScript, bundling Vite/Tailwind e construção das imagens Docker) ocorre exclusivamente nos runners do **GitHub Actions**.

A VPS (`canamed-mulher-server`, instância `e2-micro` no Google Cloud Platform) atua unicamente como ambiente de execução de containers pré-compilados baixados do **GitHub Container Registry (GHCR)**.

```
GitHub Repository (posccis/canamed | fork: victorgomes-csi/canamed)
    |
    v
GitHub Actions (.github/workflows/ci-cd.yml)
    |-- 1. Executa 303 testes unitários/integração (.NET 10 / xUnit)
    |-- 2. Executa 256 testes de interface (React 19 / Vitest) + Build TS/Vite
    |-- 3. Gera script SQL idempotente das 22 migrations EF Core (migrations.sql)
    |-- 4. Constrói imagens multi-stage enxutas (canamed-api e canamed-web)
    |-- 5. Publica imagens no GHCR com tags SHA imutáveis e latest
    |
    v  (SSH exclusivo via chave Ed25519 dedicada)
Google Cloud VPS — canamed-mulher-server (Debian 13 Trixie / e2-micro)
    |
    |-- Rede Externa (Portas 80/443 liberadas na VPC; 5432 e 8080 fechadas)
    |-- Docker Engine 29.10.1 + Compose v5.8.1 (/opt/canamed)
         |
         +-- [canamed-web] (Nginx 1.27 Alpine — Limite: 96 MB RAM)
         |     |-- Serve SPA estático compilado (React 19 + Vite + Tailwind)
         |     |-- Proxy reverso /api/v1/* -> http://backend:8080
         |     |-- Rate limiting de borda, Gzip, Security Headers e suporte Let's Encrypt
         |
         +-- [canamed-api] (ASP.NET Core 10.0 Runtime — Limite: 340 MB RAM)
         |     |-- Executa sob usuário não privilegiado `app` (UID 1654)
         |     |-- Workstation GC + Hard Heap Limit (280 MB) otimizado para e2-micro
         |     |-- Volumes persistentes: canamed_storage_data e canamed_dataprotection_keys
         |
         +-- [canamed-postgres] (PostgreSQL 17 Alpine — Limite: 280 MB RAM)
               |-- Acessível SOMENTE na rede bridge interna `canamed_internal`
               |-- Parâmetros de memória ajustados (shared_buffers=128MB, max_connections=40)
               |-- Volume persistente: canamed_postgres_data
               |-- Backup diário automatizado com checksum SHA-256 em /opt/canamed/backups
```

---

## 2. Decisões Arquiteturais para a `e2-micro` (1 GB RAM)

1. **Unificação do Servidor Frontend e Proxy Reverso (`canamed-web`):**
   - Em vez de executar dois containers Nginx separados (um para proxy reverso e outro para servir os arquivos estáticos do React), o multi-stage build de [`frontend/Dockerfile`](../../frontend/Dockerfile) empacota o bundle estático (`frontend/dist`) diretamente na imagem do proxy reverso Nginx (`nginx:1.27-alpine`).
   - Isso economiza uma instância inteira de container, elimina um salto de rede interno e mantém o consumo da camada web entre **10 MB e 25 MB de RAM**.
2. **Geração Antecipada de Migrations em Build-Time (`migrations.sql`):**
   - Executar o SDK do .NET 10 ou um processo secundário de migration bundle na VPS durante o deploy consumiria ~150 MB extras de RAM.
   - O [`backend/Dockerfile`](../../backend/Dockerfile) gera durante o build no GitHub Actions o script SQL idempotente (`/app/migrations.sql`) com todas as migrations do EF Core. Na VPS, o script [`deploy.sh`](../../deploy/scripts/deploy.sh) aplica esse SQL diretamente via `psql --single-transaction -v ON_ERROR_STOP=1`, com **custo zero de memória adicional**.
3. **Isolamento de Rede e Segurança (LGPD):**
   - Apenas o container `canamed-web` publica as portas `80` e `443` no host.
   - Os containers `canamed-api` (`:8080`) e `canamed-postgres` (`:5432`) comunicam-se exclusivamente pela rede interna Docker `canamed_internal`.

---

## 3. Fluxo de Requisições e Portas

| Serviço / Container | Imagem Base | Porta Interna | Porta Exposta no Host | Rede Docker | Usuário do Processo |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`canamed-web`** | `nginx:1.27-alpine` | `80`, `443` | `0.0.0.0:80`, `0.0.0.0:443` | `canamed_internal` | `nginx` (não-root) |
| **`canamed-api`** | `mcr.microsoft.com/dotnet/aspnet:10.0` | `8080` | *Nenhuma (isolada)* | `canamed_internal` | `app` (UID `1654`) |
| **`canamed-postgres`** | `postgres:17-alpine` | `5432` | *Nenhuma (isolada)* | `canamed_internal` | `postgres` (UID `70`) |

---

## 4. Endpoints de Observabilidade e Health Checks

- **Nginx Proxy Liveness:** `GET /healthz` -> Retorna `200 OK` (`ok`).
- **Backend API Liveness:** `GET /api/v1/health/live` -> Retorna `200 OK` (`{"status":"healthy"}`).
- **Backend + PostgreSQL Readiness:** `GET /api/v1/health/ready` -> Executa `DatabaseHealthCheck` (`CanConnectAsync()` no PostgreSQL) e retorna `200 OK` quando o banco está acessível e pronto.
