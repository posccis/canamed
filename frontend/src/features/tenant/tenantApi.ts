import { ApiError, apiGet } from '../../api/client';

export type TenantContextData = {
  slug: string;
  displayName: string;
};

export type TenantResolutionErrorKind = 'missing-subdomain' | 'clinic-not-found' | 'network-error';

export type TenantResolutionResult =
  | { status: 'ready'; tenant: TenantContextData }
  | { status: 'error'; kind: TenantResolutionErrorKind; message: string };

/**
 * Consulta o contexto público da clínica a partir do subdomínio atual (SPEC-0039).
 */
export async function resolveTenantContext(signal?: AbortSignal): Promise<TenantResolutionResult> {
  try {
    const tenant = await apiGet<TenantContextData>('/public/tenant/context', signal);
    return { status: 'ready', tenant };
  } catch (err: unknown) {
    if (err instanceof ApiError) {
      if (err.problemType?.endsWith('missing-subdomain') || err.status === 400) {
        return {
          status: 'error',
          kind: 'missing-subdomain',
          message:
            err.detail ??
            'Acesse o CANAMED pelo endereço exclusivo da sua clínica (ex.: suaclinica.canamedsolutions.com).',
        };
      }

      if (err.problemType?.endsWith('clinic-not-found') || err.status === 404) {
        return {
          status: 'error',
          kind: 'clinic-not-found',
          message:
            err.detail ??
            'Não encontramos uma clínica para este endereço. Confira o link recebido ou fale com a administração.',
        };
      }
    }

    return {
      status: 'error',
      kind: 'network-error',
      message: 'Verifique sua conexão com a internet e tente novamente em instantes.',
    };
  }
}
