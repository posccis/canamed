import { AlertCircle, Building2, RefreshCw, WifiOff } from 'lucide-react';
import { CanamedLogoLonga } from '../../shared/CanamedLogo';
import type { TenantResolutionErrorKind } from './tenantApi';

type TenantOrientationScreenProps = {
  kind: TenantResolutionErrorKind;
  onRetry?: () => void;
  retrying?: boolean;
};

/**
 * Tela dedicada de orientação quando o acesso ocorre sem subdomínio de clínica,
 * com subdomínio inexistente ou falha de conexão no boot (SPEC-0039 / Seção 9).
 * Nunca lista clínicas cadastradas (anti-enumeração LGPD).
 */
export function TenantOrientationScreen({
  kind,
  onRetry,
  retrying = false,
}: TenantOrientationScreenProps) {
  if (kind === 'missing-subdomain') {
    return (
      <main className="tenant-gate">
        <section className="tenant-card" aria-labelledby="tenant-heading">
          <div className="tenant-card__logo">
            <CanamedLogoLonga height={44} />
          </div>

          <span className="tenant-badge tenant-badge--brand">
            <Building2 size={14} aria-hidden="true" />
            Acesso por endereço exclusivo
          </span>

          <h1 id="tenant-heading" className="tenant-card__title">
            Acesse pelo endereço da sua clínica
          </h1>

          <p className="tenant-card__body">
            Por segurança e privacidade, cada clínica possui um endereço próprio para equipe e pacientes.
          </p>

          <div
            className="tenant-url-example"
            aria-label="Exemplo de endereço: https://suaclinica.canamedsolutions.com"
          >
            <span>https://</span>
            <span className="tenant-url-example__slug">suaclinica</span>
            <span>.canamedsolutions.com</span>
          </div>

          <div className="tenant-profiles" aria-label="Orientações de acesso">
            <div className="tenant-profiles__item">
              <strong>Pacientes:</strong> Use o link enviado pela clínica por WhatsApp ou SMS.
            </div>
            <div className="tenant-profiles__item">
              <strong>Equipe e médicas:</strong> Confirme o endereço salvo nos favoritos ou solicite à administração da clínica.
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (kind === 'clinic-not-found') {
    return (
      <main className="tenant-gate">
        <section className="tenant-card" aria-labelledby="tenant-heading" role="alert">
          <div className="tenant-card__logo">
            <CanamedLogoLonga height={44} />
          </div>

          <span className="tenant-badge tenant-badge--error">
            <AlertCircle size={14} aria-hidden="true" />
            Endereço não localizado
          </span>

          <h1 id="tenant-heading" className="tenant-card__title">
            Clínica não encontrada
          </h1>

          <p className="tenant-card__body">
            Não encontramos uma clínica para este endereço. Confira se o link foi digitado corretamente ou peça confirmação à administração.
          </p>

          {onRetry ? (
            <div className="tenant-card__actions">
              <button
                type="button"
                className="button button--secondary tenant-card__btn"
                onClick={onRetry}
                disabled={retrying}
              >
                <RefreshCw size={16} aria-hidden="true" />
                {retrying ? 'Verificando…' : 'Tentar novamente'}
              </button>
            </div>
          ) : null}
        </section>
      </main>
    );
  }

  return (
    <main className="tenant-gate">
      <section className="tenant-card" aria-labelledby="tenant-heading" role="alert">
        <div className="tenant-card__logo">
          <CanamedLogoLonga height={44} />
        </div>

        <span className="tenant-badge tenant-badge--error">
          <WifiOff size={14} aria-hidden="true" />
          Falha de conexão
        </span>

        <h1 id="tenant-heading" className="tenant-card__title">
          Não foi possível conectar ao ambiente da clínica
        </h1>

        <p className="tenant-card__body">
          Verifique sua conexão com a internet e tente novamente em instantes.
        </p>

        {onRetry ? (
          <div className="tenant-card__actions">
            <button
              type="button"
              className="button button--primary tenant-card__btn"
              onClick={onRetry}
              disabled={retrying}
            >
              <RefreshCw size={16} aria-hidden="true" />
              {retrying ? 'Verificando…' : 'Tentar novamente'}
            </button>
          </div>
        ) : null}
      </section>
    </main>
  );
}
