# Procedimento de Rollback — Cana Med Mulher

Como todas as imagens publicadas no GitHub Container Registry (GHCR) recebem tags imutáveis vinculadas ao commit (`sha-<7-caracteres>` e `<sha-completo>`), a reversão de uma release problemática é imediata e determinística.

---

## 1. Rollback Automático para a Versão Anterior (1 Comando na VPS)

A cada deploy executado por [`/opt/canamed/scripts/deploy.sh`](../../deploy/scripts/deploy.sh), a tag que estava em funcionamento é registrada em `/opt/canamed/.previous_image_tag`.

Para reverter imediatamente para a versão anterior:

```bash
/opt/canamed/scripts/rollback.sh
```

Para reverter para uma tag SHA específica (ex.: `sha-4796dab`):

```bash
/opt/canamed/scripts/rollback.sh sha-4796dab
```

O script:
1. Atualiza `IMAGE_TAG` em `/opt/canamed/.env`;
2. Baixa as imagens `canamed-api:<tag>` e `canamed-web:<tag>` do GHCR;
3. Recria apenas os containers `canamed-api` e `canamed-web` (mantendo o `canamed-postgres` e seus volumes intactos);
4. Aguarda e valida o status `healthy` de ambos os containers.

---

## 2. Rollback via Interface do GitHub Actions (`workflow_dispatch`)

Também é possível acionar o rollback sem acessar o terminal SSH da VPS:

1. Acesse o repositório no GitHub -> aba **Actions**.
2. Selecione o workflow **CI/CD — Build, Test, Publish GHCR & Deploy VPS**.
3. Clique em **Run workflow**.
4. No campo `deploy_tag`, informe a tag desejada (ex.: `sha-4796dab`).
5. Clique em **Run workflow**.

---

## 3. Rollback Envolvendo Banco de Dados

Caso uma release tenha introduzido alterações de schema ou dados que exijam retorno do banco de dados ao estado exato anterior ao deploy:

1. Reverta a versão dos containers da aplicação (`rollback.sh`).
2. Localize o backup preventivo gerado automaticamente antes do deploy em `/opt/canamed/backups/`:
   ```bash
   ls -lt /opt/canamed/backups/*pre-deploy*
   ```
3. Restaure o dump correspondente usando o script transacional:
   ```bash
   /opt/canamed/scripts/restore-postgres.sh /opt/canamed/backups/canamed_canamed_prod_<TIMESTAMP>_pre-deploy-<TAG>.dump
   ```
