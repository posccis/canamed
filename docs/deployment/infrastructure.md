# Infraestrutura da VPS Google Cloud — Cana Med Mulher

## 1. Especificações da Instância Real

| Atributo | Valor |
| :--- | :--- |
| **Provedor** | Google Cloud Platform (GCP) |
| **Projeto GCP** | `cana-med-devops` |
| **Nome da Instância** | `canamed-mulher-server` |
| **Instance ID** | `6908928590606581301` |
| **Zona** | `us-central1-a` |
| **Tipo de Máquina** | `e2-micro` (2 vCPUs compartilhadas, 1 GB RAM) |
| **Arquitetura** | `x86_64` / `AMD64` |
| **Sistema Operacional** | Debian GNU/Linux 13.8 (Trixie) — Kernel `6.12.117+deb13-cloud-amd64` |
| **Imagem Base** | `debian-13-trixie-v20261116` |
| **Disco Principal** | `/dev/sda1` — 10 GB Persistent Disk (`ext4`) |
| **IP Interno (VPC)** | `10.128.0.2` |
| **IP ExternoAtual** | `34.66.49.106` |
| **Network Tag** | `canamed-web` |

---

## 2. Software e Configurações Aplicadas na VPS

1. **Docker Engine & Docker Compose Plugin (Repositório Oficial Docker para Debian 13 Trixie):**
   - Fonte APT: `/etc/apt/sources.list.d/docker.sources` (`https://download.docker.com/linux/debian trixie stable`).
   - Versão do Docker Engine: `29.10.1` (`systemd` service `docker.service` habilitado no boot).
   - Versão do Docker Compose: `v5.8.1`.
   - Rotação de logs configurada em `/etc/docker/daemon.json`: `max-size: 10m`, `max-file: 3`.
2. **Swap e Gerenciamento de Memória (Kernel `sysctl`):**
   - Swap ativo: `/swapfile` de **1024 MiB (1 GB)** persistido em `/etc/fstab`.
   - Parâmetros em `/etc/sysctl.d/99-canamed-e2micro.conf`:
     - `vm.swappiness = 10` (prioriza RAM para aplicação e banco, utilizando swap apenas sob pressão).
     - `vm.vfs_cache_pressure = 50` (equilibra cache de filesystem sem sufocar processos).
     - `vm.overcommit_memory = 1` (evita falhas de `fork()` do PostgreSQL em máquinas de 1 GB).
     - `vm.dirty_background_ratio = 5` e `vm.dirty_ratio = 15` (suaviza escrita em disco).
3. **Controle de Logs do Sistema (`systemd-journald`):**
   - Configurado em `/etc/systemd/journald.conf.d/99-canamed.conf` com `SystemMaxUse=100M` e `MaxRetentionSec=14day` para proteger o disco de 10 GB.
4. **Regras de Firewall (Google Cloud VPC):**
   - `default-allow-ssh`: `tcp:22` (SSH).
   - `canamed-allow-web`: `tcp:80,tcp:443` restrito à tag `canamed-web` (apenas tráfego HTTP/HTTPS para o Nginx).
   - **Portas 5432 (PostgreSQL) e 8080 (API .NET) bloqueadas externamente.**

---

## 3. Estrutura de Diretórios na VPS (`/opt/canamed`)

```text
/opt/canamed/                          (victo:docker, chmod 750)
├── .env                               (victo:docker, chmod 600 - segredos locais de produção)
├── docker-compose.prod.yml            (victo:docker, chmod 640 - orquestração de produção)
├── .current_image_tag                 (tag SHA atualmente em execução)
├── .previous_image_tag                (tag SHA anterior para rollback imediato)
├── backups/                           (victo:docker, chmod 700 - dumps comprimidos + SHA-256)
├── logs/                              (victo:docker, chmod 750 - logs de backup com logrotate)
├── nginx/                             (victo:docker, chmod 750)
│   ├── certs/                         (victo:docker, chmod 700 - certificados TLS/Let's Encrypt)
│   ├── certbot-www/                   (victo:docker, chmod 755 - webroot ACME challenge)
│   └── default-ssl.conf.template      (template HTTPS pronto para ativação de domínio)
└── scripts/                           (victo:docker, chmod 750)
    ├── deploy.sh                      (acionado exclusivamente pelo GitHub Actions)
    ├── backup-postgres.sh             (backup pg_dump -Fc + validação + retenção 14 dias)
    ├── restore-postgres.sh            (restauração transacional com snapshot prévio)
    ├── rollback.sh                    (reversão rápida para a imagem anterior)
    └── enable-https.sh                (emissão e renovação automática Let's Encrypt)
```

---

## 4. Avaliação de Capacidade e Limitações da `e2-micro`

### Orçamento de Memória RAM (1.024 MB Totais / ~964 MiB Utilizáveis)
- **Kernel Linux + Agentes GCP (`google-guest-agent`, `google-cloud-ops-agent`, `sshd`, `dockerd`):** ~350–450 MiB.
- **`canamed-postgres` (PostgreSQL 17 Alpine ajustado):** ~60–140 MiB (limite máximo `280m`).
- **`canamed-api` (.NET 10 com Workstation GC e Heap Limit):** ~110–220 MiB (limite máximo `340m`).
- **`canamed-web` (Nginx 1.27 Alpine + SPA estático):** ~15–35 MiB (limite máximo `96m`).
- **Swap de Segurança:** `1.024 MiB` absorve páginas inativas dos agentes do sistema operacional.

### Recomendações de Evolução Futura
A instância `e2-micro` (1 GB RAM / 10 GB Disco) é **suficiente para o lançamento inicial, validação produtiva e operação de uma clínica de pequeno porte** graças às otimizações aplicadas. Contudo, para escala comercial com múltiplas clínicas simultâneas e armazenamento massivo de anexos de exames:
1. **Upgrade de Máquina:** Migrar de `e2-micro` (1 GB) para `e2-small` (2 GB RAM) ou `e2-medium` (4 GB RAM) sem necessidade de reinstalação (apenas alteração do machine type no GCP).
2. **Expansão de Disco:** Expandir o Persistent Disk de `10 GB` para `30 GB+` online via comando `gcloud compute disks resize canamed-mulher-server --size=30GB --zone=us-central1-a` (o Debian 13 possui `x-systemd.growfs` ativo em `/etc/fstab` e redimensiona a partição automaticamente).
3. **Desativação Opcional do `google-cloud-ops-agent`:** O coletor OpenTelemetry do GCP (`otelopscol` + `fluent-bit`) consome sozinho ~110 MB de RAM na `e2-micro`. Se o Cloud Monitoring detalhado do GCP não for utilizado, parar o serviço (`sudo systemctl disable --now google-cloud-ops-agent`) libera imediatamente ~110 MB de RAM física para o PostgreSQL e o .NET 10.
