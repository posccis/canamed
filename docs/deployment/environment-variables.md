# Variáveis de Ambiente — Cana Med Mulher

## 1. Arquivo `/opt/canamed/.env` na VPS (Produção)

O arquivo `/opt/canamed/.env` reside exclusivamente na VPS com permissão `chmod 600` (leitura/escrita apenas pelo proprietário `victo`) e **jamais é versionado no Git**. Um modelo de referência encontra-se em [`deploy/.env.production.example`](../../deploy/.env.production.example).

| Variável | Obrigatória | Valor Padrão / Exemplo em Produção | Descrição |
| :--- | :---: | :--- | :--- |
| `GHCR_IMAGE_PREFIX` | Sim | `ghcr.io/posccis` | Prefixo do registro de containers no GHCR (sempre em minúsculas). |
| `IMAGE_TAG` | Sim | `sha-4796dab` ou `latest` | Tag da imagem em execução. Atualizada automaticamente pelo `deploy.sh` a cada deploy do GitHub Actions. |
| `POSTGRES_DB` | Sim | `canamed_prod` | Nome do banco de dados PostgreSQL de produção. |
| `POSTGRES_USER` | Sim | `canamed_app` | Usuário dedicado da aplicação no PostgreSQL. |
| `POSTGRES_PASSWORD` | Sim | *(256-bit hex aleatório)* | Senha criptograficamente forte gerada via `openssl rand -hex 32`. |
| `CORS_ALLOWED_ORIGINS` | Sim | `http://34.66.49.106,https://34.66.49.106` | Lista separada por vírgulas das origens permitidas pela política CORS (`Canamed:Cors:AllowedOrigins`). Adicione o domínio definitivo quando configurado. |
| `BACKUP_RETENTION_DAYS` | Não | `14` | Dias de retenção local dos dumps do PostgreSQL em `/opt/canamed/backups`. |

---

## 2. Variáveis Injetadas no Container `canamed-api` (.NET 10)

O [`deploy/docker-compose.prod.yml`](../../deploy/docker-compose.prod.yml) mapeia automaticamente as variáveis para a hierarquia de configuração do ASP.NET Core:

| Variável no Container Backend | Origem / Valor | Finalidade |
| :--- | :--- | :--- |
| `ASPNETCORE_ENVIRONMENT` | `Production` | Desativa dados sintéticos (`DevelopmentDataSeeder`), desativa cabeçalhos de teste (`TrustActorHeaders`), ativa bloqueio de conta e MFA obrigatório para gestores. |
| `ASPNETCORE_URLS` | `http://+:8080` | Faz o Kestrel escutar na porta interna `8080` da rede `canamed_internal`. |
| `ConnectionStrings__Canamed` | Composta via `POSTGRES_*` | Connection string Npgsql apontando para `Host=postgres;Port=5432` com `Maximum Pool Size=25`. Validada no boot por `StartupRequirements.EnsureSatisfied()`. |
| `Canamed__Cors__AllowedOrigins` | `${CORS_ALLOWED_ORIGINS}` | Origens autorizadas a trafegar o cookie de sessão `canamed_session` (`httpOnly`). |
| `Canamed__Storage__BasePath` | `/app/storage` | Caminho montado no volume persistente `canamed_storage_data` para anexos clínicos privados (SPEC-0028). |
| `Canamed__Security__KeyRingPath` | `/app/dataprotection-keys` | Caminho montado no volume persistente `canamed_dataprotection_keys` para preservação das chaves de criptografia em repouso (LGPD / RN-012). |
| `DOTNET_gcServer` | `0` | Ativa o Workstation GC, reduzindo significativamente a reserva de memória em VMs de 1 GB RAM. |
| `DOTNET_GCHeapHardLimit` | `0x11800000` (~280 MB) | Teto rígido do heap gerenciado do .NET para evitar acionamento do OOM Killer do Linux. |

---

## 3. Variáveis de Build do Frontend (`canamed-web`)

| Argumento de Build (`ARG`) | Valor de Produção | Finalidade |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `/api/v1` | Configura o cliente HTTP ([`frontend/src/api/client.ts`](../../frontend/src/api/client.ts)) para realizar chamadas relativas na mesma origem, roteadas pelo proxy reverso Nginx para `http://backend:8080/api/v1`. |
