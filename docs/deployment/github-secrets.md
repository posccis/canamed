# Configuração de GitHub Secrets — Cana Med Mulher

Para que o workflow [`.github/workflows/ci-cd.yml`](../../.github/workflows/ci-cd.yml) execute o deploy automatizado na VPS após a aprovação dos testes e publicação das imagens no GHCR, configure os seguintes **Repository Secrets** no GitHub (`Settings` -> `Secrets and variables` -> `Actions` -> `New repository secret`):

## 1. Secrets Obrigatórios

| Nome do Secret | Valor a Configurar | Descrição |
| :--- | :--- | :--- |
| **`VPS_HOST`** | `34.66.49.106` | Endereço IP externo (ou domínio) da instância `canamed-mulher-server` no Google Cloud. |
| **`VPS_USER`** | `victo` | Usuário Linux na VPS com permissão no grupo `docker` e posse de `/opt/canamed`. |
| **`VPS_DEPLOY_PATH`** | `/opt/canamed` | Diretório exclusivo preparado na VPS para o Cana Med Mulher. |
| **`VPS_SSH_KEY`** | *(Chave privada Ed25519 exclusiva gerada na VPS)* | Conteúdo integral do arquivo `/home/victo/.ssh/github_actions_canamed_ed25519` (incluindo as linhas `-----BEGIN OPENSSH PRIVATE KEY-----` e `-----END OPENSSH PRIVATE KEY-----`). |

---

## 2. Secret Opcional (Apenas se o Pacote GHCR Privado Exigir PAT Externo)

| Nome do Secret | Valor | Descrição |
| :--- | :--- | :--- |
| **`GHCR_READ_TOKEN`** | *(Opcional)* | Por padrão, o workflow utiliza o próprio `${{ secrets.GITHUB_TOKEN }}` automático do GitHub Actions (que já possui permissão `packages: write` / `read`) para autenticar o `docker pull` na VPS e faz `docker logout` em seguida. Caso deseje utilizar um Personal Access Token (Classic) específico com escopo mínimo `read:packages`, defina-o em `GHCR_READ_TOKEN`. |

---

## 3. Como Obter a Chave SSH Exclusiva do GitHub Actions (`VPS_SSH_KEY`)

Uma chave Ed25519 dedicada exclusivamente ao GitHub Actions (separada da chave administrativa do Google Cloud/Antigravity) já foi gerada e autorizada na VPS em `/home/victo/.ssh/github_actions_canamed_ed25519`:

- **Comentário da chave:** `github-actions-deploy@canamed-mulher`
- **Fingerprint SHA256:** `SHA256:ed63As86CWNCdVDPLRDqkknpaZCnVz6tDPckLHpJW+0`

Para exibir a chave privada e colá-la no secret `VPS_SSH_KEY` do GitHub, execute localmente:

```powershell
& "C:\Users\victo\AppData\Local\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd" compute ssh canamed-mulher-server --zone=us-central1-a --command="cat ~/.ssh/github_actions_canamed_ed25519"
```

### Rotação ou Revogação da Chave de CI/CD
Caso deseje revogar ou rotacionar a chave do GitHub Actions no futuro sem afetar o acesso administrativo:
1. Remova a linha terminada em `github-actions-deploy@canamed-mulher` de `/home/victo/.ssh/authorized_keys`.
2. Gere um novo par com `ssh-keygen -t ed25519 -C "github-actions-deploy@canamed-mulher" -f ~/.ssh/github_actions_canamed_ed25519 -N ""`.
3. Adicione a nova `.pub` ao `authorized_keys` e atualize o secret `VPS_SSH_KEY` no GitHub.
