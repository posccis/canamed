# SPEC-0039 — Ambiente Isolado por Clínica via Subdomínio e Bootstrap de Clínica Piloto

| Campo | Valor |
| :--- | :--- |
| **ID** | SPEC-0039 |
| **Título** | Ambiente Isolado por Clínica via Subdomínio e Bootstrap de Clínica Piloto |
| **Status** | Aprovada |
| **Versão** | 1.0 |
| **Data** | 2026-12-03 |
| **Autor** | Agente Planejador (CANAMED) |
| **Revisores** | Medical Systems Domain Expert, UI/UX Design Planner |
| **Módulos afetados** | infraestrutura (Nginx), backend (Api, Application, Domain, Infrastructure, Bootstrap CLI), frontend (Boot / Roteamento / Telas de Orientação) |
| **ADRs relacionados** | ADR-0003, ADR-0004, ADR-0006, ADR-0007, ADR-0008, ADR-0010, ADR-0011 |

---

## 1. Objetivo

Garantir que cada clínica opere em um ambiente logicamente isolado e endereçável por subdomínio próprio (`<slug>.canamedsolutions.com` em produção e `<slug>.localhost` em desenvolvimento e túnel IAP), eliminando fallbacks silenciosos para clínica padrão, bloqueando acessos cruzados entre clínicas (cross-tenant) em todas as superfícies e provendo um mecanismo CLI administrativo seguro para provisionar a primeira clínica piloto em `canamed_prod`.

Pergunta de controle do `GEMINI.md`: **isso reduz atrito na rotina da clínica?**
Sim. Equipe médica, recepção e pacientes passam a acessar um endereço único e previsível da sua clínica, evitando troca acidental de unidade e eliminando scripts manuais no banco para implantação inicial.

## 2. Contexto

Conforme `docs/visao-produto.md` e o ADR-0011, o CANAMED segrega suas superfícies por URL (`/app`, `/medico`, `/p`, `/sala`) sobre uma arquitetura multi-tenant centrada em `Clinic` (`backend/src/Canamed.Domain/Clinics/Clinic.cs`), que já possui `Slug` e `DisplayName`.

No estado anterior do repositório:
- O frontend utilizava fallback estático (`DEFAULT_CLINIC_SLUG = 'cana-med'` em `routes.ts`, `PatientLayout.tsx` e `HomePage.tsx`).
- O backend resolvia a clínica apenas pela sessão autenticada (`memberships[0]`), por `FirstOrDefaultAsync()` no Portal da Paciente, ou por `clinicId` arbitrário em rotas públicas/TV/totem, sem validar o subdomínio da requisição HTTP.
- CORS (`Program.cs`) e `CsrfProtectionMiddleware` dependiam de lista estática exata, incompatível com subdomínios dinâmicos.
- `canamed_prod` inicia vazio (`DevelopmentDataSeeder` restrito a `Development`), sem comando oficial de bootstrap da clínica piloto.

## 3. Escopo

### 3.1 Dentro do escopo

- **Nginx e `ForwardedHeaders`:** Preservar `Host`, `X-Forwarded-Host` e `X-Forwarded-Proto` atrás do proxy reverso confiável, garantindo `Request.IsHttps = true` e cookie `Secure` em produção.
- **Resolvedor centralizado de Tenant por Subdomínio (.NET 10):** Extração, normalização e validação do `slug` a partir do `Host` (ou `X-Forwarded-Host` confiável) para `<slug>.canamedsolutions.com` (produção) e `<slug>.localhost` (dev/túnel IAP).
- **Endpoint público `GET /api/v1/public/tenant/context`:** Retorna metadados mínimos (`slug`, `displayName`) quando válido ou erro tipado (`missing-subdomain` / `clinic-not-found`).
- **Isolamento estrito anti-cross-tenant em todas as superfícies:**
  - `AuthService.LoginAsync` e `CompleteMfaLoginAsync` vinculam a sessão obrigatoriamente ao `ClinicId` do subdomínio (nunca `memberships[0]`).
  - `SessionAuthenticationMiddleware` valida que `session.ClinicId` coincide com o tenant do subdomínio, bloqueando divergências e limpando cookie/contexto.
  - Endpoints do Portal da Paciente (`/api/v1/portal/*`), TV (`/api/v1/tv-display/*`), Totem (`/api/v1/kiosk/*`), Políticas/Privacidade/DPO com `clinicId` explícito e rotas públicas `/api/v1/public/clinics/{slug}/meta` validam correspondência estrita com o tenant do subdomínio, eliminando fallbacks `FirstOrDefaultAsync()`.
- **CORS e CSRF dinâmicos por subdomínio:** Política `canamed-spa` e `CsrfProtectionMiddleware` aceitam origens `https://<slug>.canamedsolutions.com` e `http(s)://<slug>.localhost[:porta]` (em dev/túnel), proibindo wildcard `*` com credenciais.
- **Frontend (`TenantBootGate` e `TenantOrientationScreen`):** Boot check obrigatório com delay anti-flicker, telas acessíveis (WCAG AA) seguindo tokens de `theme.css`, remoção total de `DEFAULT_CLINIC_SLUG` e de fallback offline silencioso no login.
- **Bootstrap CLI seguro da clínica piloto:** Comando administrativo idempotente (`--bootstrap-clinic`) via variáveis de ambiente (nunca senha em argumento CLI) aplicando `PasswordPolicy.Validate` e provisionando usuário com papel `Manager` (gestor com MFA obrigatório, respeitando segregação clínica da SPEC-0034).

### 3.2 Fora do escopo

- Provisionamento automático de DNS wildcard externo, emissão automatizada de certificado TLS wildcard DNS-01 (documentado como pré-requisito para ativação de HTTPS multi-subdomínio) ou painel SaaS de self-signup.
- Domínios customizados próprios por clínica.
- Alteração de `MedicalDocumentEndpoints.GenerateStandardPdf` (registrado como follow-up).
- Dados clínicos sintéticos em produção (proibidos pelo ADR-0003).

## 4. Atores e Permissões

| Ator | Permissão necessária | Observações |
| :--- | :--- | :--- |
| Visitante anônimo | Público (`AllowAnonymous`, com rate limit) | Consulta apenas `/api/v1/public/tenant/context` no subdomínio atual, sem listagem de clínicas. |
| Operador / Profissional | Credenciais + vínculo ativo na clínica do subdomínio | Bloqueado se tentar login ou usar sessão em subdomínio de outra clínica. |
| Operador de Infraestrutura (Bootstrap CLI) | Acesso administrativo ao container/banco em produção | Executa bootstrap fora da superfície web pública; senha via variável de ambiente. |

## 5. Regras de Negócio

| ID | Regra | Justificativa / origem |
| :--- | :--- | :--- |
| RN-001 | **Domínio canônico por ambiente:** Produção atende `<slug>.canamedsolutions.com` (HTTPS); desenvolvimento e túnel IAP atendem `<slug>.localhost[:porta]` (ex.: `clinica-piloto.localhost:8088`). | Decisão arquitetural e isolamento de origem por clínica. |
| RN-002 | **Zero fallback e anti-enumeração (LGPD):** Acessos sem subdomínio (`localhost`, `127.0.0.1`, `34.66.49.106`, `canamedsolutions.com`, `www.canamedsolutions.com`) ou a subdomínios inexistentes/reservados não redirecionam para clínica padrão nem listam clínicas cadastradas. | LGPD (minimização e sigilo) e prevenção contra enumeração. |
| RN-003 | **Resolução, validação e reserva de slug:** Extração do `slug` via `Host`/`X-Forwarded-Host` confiável (`ForwardedHeaders`), normalizado em minúsculas (`3..60` chars, `^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$`). Subdomínios reservados (`www`, `api`, `admin`, `static`, `app`, `medico`, `portal`, `sala`, `auth`, `sso`, `dpo`, `status`, `cdn`, `assets`, `mail`, `dev`, `staging`, `test`) são rejeitados. `Clinic.Slug` não deve ser reutilizado entre clínicas distintas. | Integridade de roteamento e prevenção de sequestro de links clínicos. |
| RN-004 | **Isolamento anti-cross-tenant global:** Cookie `canamed_session` permanece host-only (sem `Domain` wildcard) e `Secure` quando `Request.IsHttps` (via `ForwardedHeaders`). Login, MFA, `SessionAuthenticationMiddleware`, Portal da Paciente, TV, Totem e rotas com `clinicId` ou `{slug}` exigem correspondência estrita com o tenant do subdomínio. Divergências retornam `403`/`404` e geram auditoria. | Zero Trust / OWASP Broken Access Control / CFM / LGPD. |
| RN-005 | **CORS e CSRF dinâmicos sem curinga:** `Program.cs` e `CsrfProtectionMiddleware` validam origens dinamicamente para `https://<slug>.canamedsolutions.com` e `http(s)://<slug>.localhost[:porta]` (quando `AllowLocalhostSubdomains` ativo), mantendo `AllowCredentials()` e `X-Canamed-Requested-With: canamed-spa`. | Segurança de sessão em cookie. |
| RN-006 | **Boot check obrigatório e remoção de fallback no frontend:** `TenantBootGate` consulta `/api/v1/public/tenant/context` antes de montar `/app`, `/medico`, `/p`, `/sala` ou `/`. `DEFAULT_CLINIC_SLUG` e fallback offline silencioso no login são removidos. | Prevenção de acesso em contexto errado (ADR-0011). |
| RN-007 | **Bootstrap seguro da clínica piloto (CLI):** Comando CLI idempotente (`--bootstrap-clinic`) lê parâmetros de variáveis de ambiente (`CANAMED_BOOTSTRAP_*`, proibindo senha em argumento CLI), valida senha com `PasswordPolicy.Validate`, cria `Clinic` + `User` + `ClinicMembership` com papel `Manager` (gestor com MFA obrigatório, respeitando segregação clínica da SPEC-0034) e nunca gera dados fictícios. | ADR-0003, ADR-0004, SPEC-0034 e CFM 2.217/2018. |
| RN-008 | **Troca de clínica (`SPEC-0024`) sob subdomínios:** A troca de clínica entre subdomínios exige nova autenticação no subdomínio de destino (isolamento forte de cookie host-only entre controladores LGPD); o frontend redireciona para `https://<slug-destino>.canamedsolutions.com` (ou `<slug-destino>.localhost:<porta>`). | Isolamento forte LGPD entre controladores distintos. |

## 6. Fluxos

### 6.1 Fluxo principal — F-001 (Resolução de Tenant no Boot)
1. O navegador acessa `https://<slug>.canamedsolutions.com` (ou `http://<slug>.localhost:8088` via túnel IAP).
2. O Nginx encaminha `Host`, `X-Forwarded-Host` e `X-Forwarded-Proto` para a API.
3. `TenantBootGate` consulta `GET /api/v1/public/tenant/context` (aguardando `180ms` antes de exibir spinner para evitar flicker).
4. Se `200 OK`, o frontend armazena `{ slug, displayName }` em contexto e libera a superfície solicitada exibindo `displayName` e atualizando `document.title`.

### 6.2 Fluxos alternativos e exceções
- **F-002 (`missing-subdomain`):** Acesso via domínio raiz, `www`, IP direto ou `localhost` puro. API retorna `400 Bad Request` (`type: .../missing-subdomain`). Frontend exibe `TenantOrientationScreen` **sem botão de retry** e **sem listagem/busca de clínicas**.
- **F-003 (`clinic-not-found`):** Subdomínio inexistente ou reservado. API retorna `404 Not Found` (`type: .../clinic-not-found`). Frontend exibe `TenantOrientationScreen` com ação secundária `.button--secondary` ("Tentar novamente").
- **F-004 (Bloqueio cross-tenant):** Login sem vínculo na clínica do subdomínio ou uso de sessão/rota de outra clínica retorna `403 Forbidden`, registra auditoria e limpa estado local/cookie no cliente.

## 7. Modelo de Dados

- `Clinic` (`Slug` com índice único, `Name`, `PublicName`): sem alteração estrutural obrigatória para a clínica piloto; verificar existência de índice único em `Clinic.Slug` nas migrations existentes.
- **Classificação LGPD:** Dados cadastrais da clínica e operadores (sem dados sensíveis de saúde na camada de resolução de subdomínio).
- **Retenção:** Conforme Lei nº 13.787/2018 (mínimo 20 anos para prontuários vinculados).

## 8. Contrato de API

| Método | Rota | Autorização | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/public/tenant/context` | `AllowAnonymous` (rate limit público) | Retorna `{ "slug": "...", "displayName": "..." }` (minimização LGPD: sem expor `clinicId` interno se não necessário antes do login) ou `ProblemDetails` (`missing-subdomain` / `clinic-not-found`). |
| `POST` | `/api/v1/auth/login` | `AllowAnonymous` (rate limit login) | Autentica vinculando obrigatoriamente ao tenant resolvido pelo subdomínio (`403` se sem vínculo). |
| `GET` | `/api/v1/auth/session` | Sessão válida | Valida `session.ClinicId == tenant.ClinicId`. |

## 9. Interface e Experiência

Diretrizes consolidadas pelo `@ui-ux-design-planner`:
- **Tokens estritos de `theme.css`:** Usar `--base-bg`, `--base-surface`, `--base-border`, `--brand-primary`, `--brand-hover`, `--brand-soft`, `--content-primary`, `--content-secondary`, `--status-error-bg` e `#8A1F1F` (proibido `--content-muted`, `--brand-magenta` ou `--brand-lilac` em texto corrido; proibido gradientes teal residuais).
- **Anti-flicker e motion (`TenantBootGate`):** Delay de `180ms` antes de renderizar spinner; `role="status"` + `aria-live="polite"`; suporte a `prefers-reduced-motion: reduce`.
- **Hierarquia dos erros (`TenantOrientationScreen`):**
  - `missing-subdomain`: `CanamedLogoLonga` (respiro `24px`), badge `--brand-soft`, título `"Acesse pelo endereço da sua clínica"`, exemplo estático `https://suaclinica.canamedsolutions.com`, micro-orientação paciente vs. equipe, **sem botão "Tentar novamente"** e **sem listagem de clínicas**.
  - `clinic-not-found`: `CanamedLogoLonga`, badge de atenção (`--status-error-bg` / `#8A1F1F`), título `"Clínica não encontrada"`, instrução de conferência e botão secundário `.button--secondary` (`"Tentar novamente"`).
  - Erro de rede no boot: título `"Não foi possível conectar ao ambiente da clínica"` e botão primário `.button--primary` (`"Tentar novamente"`).
- **Acessibilidade:** Foco visível `:focus-visible` com `outline: 2px solid var(--brand-primary)`, `min-height: 44px` nos botões, `overflow-wrap: anywhere` em URLs e atualização dinâmica de `document.title`.
- **Contexto pós-boot:** Exibir `displayName` na entrada (`HomePage`, `LoginPage`, `PatientLayout`) e remover `DEFAULT_CLINIC_SLUG` e o fallback offline silencioso de `HomePage.tsx`.

## 10. Critérios de Aceitação

- **CA-001:** `GET /api/v1/public/tenant/context` com `Host: clinica-piloto.canamedsolutions.com` (ou `clinica-piloto.localhost:8088`) retorna `200 OK` com `slug` e `displayName`.
- **CA-002:** Acesso sem subdomínio (`localhost`, `127.0.0.1`, `34.66.49.106`, `canamedsolutions.com`, `www.canamedsolutions.com`) retorna `400` (`missing-subdomain`) e exibe `TenantOrientationScreen` sem listar clínicas.
- **CA-003:** Subdomínio inexistente ou reservado retorna `404` (`clinic-not-found`) e exibe `TenantOrientationScreen` com ação secundária de retry.
- **CA-004:** Login ou sessão de clínica A em subdomínio da clínica B é bloqueado (`403 Forbidden`) com auditoria; rotas de Portal/TV/Totem/DPO com `clinicId` ou `{slug}` divergente são bloqueadas.
- **CA-005:** CORS e `CsrfProtectionMiddleware` aceitam subdomínios válidos com credenciais e rejeitam origens não autorizadas.
- **CA-006:** `ForwardedHeaders` garante `Request.IsHttps` atrás do Nginx e `AllowedHosts` restringe hosts inválidos em produção.
- **CA-007:** Comando CLI `--bootstrap-clinic` cria clínica piloto + usuário `Manager` de forma idempotente lendo senha de variável de ambiente e validando `PasswordPolicy`.

## 11. Casos de Erro

- `ER-001` (`missing-subdomain`), `ER-002` (`clinic-not-found`), `ER-003` (`403` cross-tenant com limpeza de estado local no frontend), `ER-004` (falha de bootstrap CLI sem vazar senha).

## 12. Impacto em Outras Funcionalidades

- `AuthService`, `SessionAuthenticationMiddleware`, `PortalEndpoints`/`PortalRepository`, `TvDisplayEndpoints`, `KioskEndpoints`, `PublicPortalEndpoints`, `Program.cs`, `CsrfProtectionMiddleware`, `SecurityHeadersMiddleware`, `deploy/nginx/conf.d/*` e frontend (`App.tsx`, `HomePage.tsx`, `LoginPage.tsx`, `PatientLayout.tsx`, `routes.ts`, `theme.css`).

## 13. Requisitos de Segurança, Legais, Não Funcionais, Testes e Auditoria

- Conformidade LGPD (Art. 5º/11, anti-enumeração), Lei 13.787/2018, CFM/SBIS NGS2, cookies `httpOnly` + `Secure` + `SameSite=Lax` host-only, `Cache-Control: no-store` e `X-Robots-Tag: noindex, nofollow` em superfícies da clínica.
- Testes unitários (subdomínio, CORS/CSRF, auth cross-tenant), testes de integração (API + PostgreSQL/InMemory) e testes Vitest (`TenantBootGate`, `TenantOrientationScreen`).
- Auditoria *append-only* para `tenant-access-denied`, `cross-tenant-session-blocked` e `clinic-bootstrapped`.
