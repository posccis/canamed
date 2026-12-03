import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CanamedLogoLonga } from '../../shared/CanamedLogo';
import {
  resolveTenantContext,
  type TenantContextData,
  type TenantResolutionErrorKind,
} from './tenantApi';
import { TenantProvider } from './TenantContext';
import { TenantOrientationScreen } from './TenantOrientationScreen';

type BootState =
  | { status: 'loading' }
  | { status: 'ready'; tenant: TenantContextData }
  | { status: 'error'; kind: TenantResolutionErrorKind };

const ANTI_FLICKER_DELAY_MS = 180;

/**
 * Portão de inicialização por subdomínio (SPEC-0039).
 * Bloqueia a renderização de qualquer superfície clínica ou pública até que o subdomínio
 * seja validado em `/api/v1/public/tenant/context`.
 */
export function TenantBootGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BootState>({ status: 'loading' });
  const [showSpinner, setShowSpinner] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const loadTenant = useCallback(async (signal?: AbortSignal) => {
    const result = await resolveTenantContext(signal);
    if (signal?.aborted) {
      return;
    }

    if (result.status === 'ready') {
      document.title = `${result.tenant.displayName} — CANA MED Mulher`;
      setState({ status: 'ready', tenant: result.tenant });
      return;
    }

    if (result.kind === 'missing-subdomain') {
      document.title = 'Acesse pelo endereço da clínica — CANA MED Mulher';
    } else if (result.kind === 'clinic-not-found') {
      document.title = 'Clínica não encontrada — CANA MED Mulher';
    } else {
      document.title = 'Erro de conexão — CANA MED Mulher';
    }

    setState({ status: 'error', kind: result.kind });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => setShowSpinner(true), ANTI_FLICKER_DELAY_MS);

    void loadTenant(controller.signal);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadTenant]);

  const handleRetry = useCallback(async () => {
    setRetrying(true);
    await loadTenant();
    setRetrying(false);
  }, [loadTenant]);

  if (state.status === 'loading') {
    if (!showSpinner) {
      return <main className="tenant-gate" aria-busy="true" />;
    }

    return (
      <main className="tenant-gate" aria-busy="true">
        <div className="tenant-loading" role="status" aria-live="polite">
          <CanamedLogoLonga height={40} />
          <div className="tenant-spinner" aria-hidden="true" />
          <p className="tenant-loading__label">Identificando ambiente da clínica…</p>
        </div>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <TenantOrientationScreen
        kind={state.kind}
        onRetry={state.kind === 'missing-subdomain' ? undefined : handleRetry}
        retrying={retrying}
      />
    );
  }

  return <TenantProvider value={state.tenant}>{children}</TenantProvider>;
}
