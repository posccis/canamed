import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import * as clientModule from '../../api/client';
import { TenantBootGate } from './TenantBootGate';
import { useTenant } from './TenantContext';

function TenantProbe() {
  const tenant = useTenant();
  return <div data-testid="tenant-ready">{tenant.displayName} ({tenant.slug})</div>;
}

describe('TenantBootGate (SPEC-0039)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renderiza os filhos e atualiza document.title quando o subdomínio é válido', async () => {
    vi.spyOn(clientModule, 'apiGet').mockResolvedValueOnce({
      slug: 'clinica-piloto',
      displayName: 'Clínica Piloto',
    });

    render(
      <TenantBootGate>
        <TenantProbe />
      </TenantBootGate>,
    );

    expect(await screen.findByTestId('tenant-ready')).toHaveTextContent('Clínica Piloto (clinica-piloto)');
    expect(document.title).toContain('Clínica Piloto');
  });

  it('exibe tela de orientação sem botão de retry quando falta subdomínio (missing-subdomain)', async () => {
    vi.spyOn(clientModule, 'apiGet').mockRejectedValueOnce(
      new ApiError(400, 'Subdomínio obrigatório', {
        problemType: 'https://canamed.dev/problems/missing-subdomain',
        detail: 'Acesse pelo subdomínio da clínica.',
      }),
    );

    render(
      <TenantBootGate>
        <TenantProbe />
      </TenantBootGate>,
    );

    expect(await screen.findByRole('heading', { name: /Acesse pelo endereço da sua clínica/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tentar novamente/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId('tenant-ready')).not.toBeInTheDocument();
  });

  it('exibe tela de clínica não encontrada com ação secundária quando subdomínio não existe', async () => {
    vi.spyOn(clientModule, 'apiGet').mockRejectedValueOnce(
      new ApiError(404, 'Clínica não encontrada', {
        problemType: 'https://canamed.dev/problems/clinic-not-found',
      }),
    );

    render(
      <TenantBootGate>
        <TenantProbe />
      </TenantBootGate>,
    );

    expect(await screen.findByRole('heading', { name: /Clínica não encontrada/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument();
  });

  it('exibe erro de conexão quando a API está indisponível', async () => {
    vi.spyOn(clientModule, 'apiGet').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    render(
      <TenantBootGate>
        <TenantProbe />
      </TenantBootGate>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Não foi possível conectar/i })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument();
  });
});
