import { createContext, useContext } from 'react';
import type { TenantContextData } from './tenantApi';

const TenantContext = createContext<TenantContextData | null>(null);

export const TenantProvider = TenantContext.Provider;

/**
 * Retorna a clínica resolvida pelo subdomínio atual.
 * Quando renderizado fora do `TenantBootGate` (ex.: testes unitários isolados de página),
 * retorna `null` para manter testabilidade sem acoplamento.
 */
export function useOptionalTenant(): TenantContextData | null {
  return useContext(TenantContext);
}

/** Exige o contexto da clínica resolvida pelo subdomínio. */
export function useTenant(): TenantContextData {
  const tenant = useContext(TenantContext);
  if (!tenant) {
    throw new Error('useTenant deve ser usado dentro de um TenantBootGate.');
  }
  return tenant;
}
