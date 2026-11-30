# Política de Backup e Restauração do PostgreSQL — Cana Med Mulher

Em conformidade com a **LGPD (Lei nº 13.709/2018)** e a **Lei do Prontuário Eletrônico (Lei nº 13.787/2018)**, todos os dados clínicos, chaves criptográficas e documentos do Cana Med Mulher residem em volumes persistentes protegidos e contam com rotinas automatizadas de backup e verificação de integridade.

---

## 1. Volumes Persistentes (Nunca Removidos em Deploy)

| Volume Docker | Caminho no Container | Conteúdo Crítico |
| :--- | :--- | :--- |
| **`canamed_postgres_data`** | `/var/lib/postgresql/data` | Base de dados relacional completa (`canamed_prod`). |
| **`canamed_storage_data`** | `/app/storage` | Anexos de exames, laudos e arquivos clínicos privados. |
| **`canamed_dataprotection_keys`** | `/app/dataprotection-keys` | Chaves criptográficas XML do ASP.NET Core DataProtection usadas para cifrar colunas sensíveis em repouso (RN-012). |

> **REGRA CRÍTICA:** Jamais execute `docker compose down -v` ou `docker volume rm` em produção.

---

## 2. Backup Automatizado e Preventivo

O script [`/opt/canamed/scripts/backup-postgres.sh`](../../deploy/scripts/backup-postgres.sh) é executado automaticamente em dois momentos:

1. **Agendamento Diário (`cron`):**
   - Configurado em `/etc/cron.d/canamed-backup` para rodar todos os dias às `06:00 UTC` (`03:00 BRT`).
   - Log de execução gravado em `/opt/canamed/logs/backup.log` (com rotação automática via `/etc/logrotate.d/canamed`).
2. **Pré-Deploy (Antes de Migrations):**
   - Acionado automaticamente por `deploy.sh` antes de aplicar qualquer migration do EF Core (`pre-deploy-<tag>`).

### Características Técnicas do Backup
- Utiliza `pg_dump -Fc --no-owner --no-acl` (formato customizado comprimido nativo do PostgreSQL, consistente em nível de transação sem bloquear leituras/escritas).
- Gera arquivo `.sha256` pareado e valida o catálogo interno do dump com `pg_restore --list`.
- Aplica permissão estrita `chmod 600` nos arquivos gerados em `/opt/canamed/backups/`.
- Aplica política de retenção local de `14 dias` (`BACKUP_RETENTION_DAYS=14`) para preservar espaço livre no disco de 10 GB da `e2-micro`.

### Como Executar um Backup Manual Imediato
```bash
/opt/canamed/scripts/backup-postgres.sh manual-antes-manutencao
```

---

## 3. Procedimento Documentado de Restauração

Para restaurar o banco de dados a partir de um backup existente em `/opt/canamed/backups/`:

1. Liste os backups disponíveis:
   ```bash
   ls -lh /opt/canamed/backups/*.dump
   ```
2. Execute o script controlado [`/opt/canamed/scripts/restore-postgres.sh`](../../deploy/scripts/restore-postgres.sh) informando o arquivo desejado:
   ```bash
   /opt/canamed/scripts/restore-postgres.sh /opt/canamed/backups/canamed_canamed_prod_20261130T060000Z_scheduled.dump
   ```
3. O script executa automaticamente as 4 etapas de segurança:
   - **Etapa 1:** Valida o hash `SHA-256` do arquivo `.dump.sha256` para garantir ausência de corrupção.
   - **Etapa 2:** Gera um snapshot de segurança (`pre-restore-safety`) do estado atual do banco antes de sobrescrever.
   - **Etapa 3:** Pausa o container `canamed-api` e executa `pg_restore --clean --if-exists --single-transaction`.
   - **Etapa 4:** Reinicia o `canamed-api` e valida o endpoint `GET /api/v1/health/ready`.
