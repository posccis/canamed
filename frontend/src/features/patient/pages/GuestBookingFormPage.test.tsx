import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GuestBookingFormPage } from './GuestBookingFormPage';
import { patientApi } from '../patientApi';

vi.mock('../patientApi', () => ({
  patientApi: {
    bookGuestAppointment: vi.fn(),
    getPortalMeta: vi.fn().mockResolvedValue(null),
  },
}));

describe('GuestBookingFormPage Component (Tela 3 - SPEC-0036 / Stitch)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderiza resumo com médica selecionável, data, sala/clínica, campos CFM e triagem', () => {
    render(
      <GuestBookingFormPage
        clinicLabel="Unidade Recife"
        doctors={[
          { id: 'doc-1', name: 'Dra. Beatriz Faria', crm: 'CRM-PE 184.220' },
          { id: 'doc-2', name: 'Dra. Camila Duarte', crm: 'CRM-PE 201.110' },
        ]}
        professionalId="doc-1"
      />,
    );

    // Escolha do médico e data
    expect(screen.getByLabelText(/Médica\(o\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Data da Consulta/i)).toBeInTheDocument();
    expect(screen.getByText(/Sala \/ Clínica/i)).toBeInTheDocument();
    expect(screen.getByText('Unidade Recife')).toBeInTheDocument();

    // Campos CFM
    expect(screen.getByLabelText(/Nome Completo da Paciente/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/CPF \(Obrigatório CFM\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Data de Nascimento/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/WhatsApp para Receitas/i)).toBeInTheDocument();

    // Triagem
    expect(screen.getByText(/Possui alergia medicamentosa comum\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Você está gestante no momento\?/i)).toBeInTheDocument();

    // Sem elementos removidos (preço, faturamento, dúvidas, nav)
    expect(screen.queryByText(/R\$ 290/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Dados de Faturamento/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Dúvidas antes de entrar/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Confirmar Agendamento/i })).toBeInTheDocument();
  });

  it('valida CPF e impede envio quando CPF for inválido', async () => {
    render(<GuestBookingFormPage />);

    fireEvent.change(screen.getByLabelText(/Nome Completo da Paciente/i), {
      target: { value: 'Mariana Silveira' },
    });
    const cpfInput = screen.getByLabelText(/CPF \(Obrigatório CFM\)/i);
    fireEvent.change(cpfInput, { target: { value: '111.111.111-11' } });

    const submitBtn = screen.getByRole('button', { name: /Confirmar Agendamento/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText(/CPF inválido/i)).toBeInTheDocument();
    expect(patientApi.bookGuestAppointment).not.toHaveBeenCalled();
  });

  it('permite escolher médica, selecionar alergias, marcar gestante e submeter com sucesso', async () => {
    const handleSuccess = vi.fn();
    vi.mocked(patientApi.bookGuestAppointment).mockResolvedValueOnce({
      appointmentId: 'appt-123',
      startsAt: '2026-12-10T14:00:00Z',
      doctorName: 'Dra. Camila Duarte',
      meetUrl: 'https://meet.canamed.com.br/sala/appt-123',
    });

    render(
      <GuestBookingFormPage
        clinicId="clinic-test"
        doctors={[
          { id: 'doc-1', name: 'Dra. Beatriz Faria' },
          { id: 'doc-2', name: 'Dra. Camila Duarte' },
        ]}
        professionalId="doc-1"
        onSuccess={handleSuccess}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Médica\(o\)/i), {
      target: { value: 'doc-2' },
    });
    fireEvent.change(screen.getByLabelText(/Data da Consulta/i), {
      target: { value: '2026-12-10' },
    });
    fireEvent.change(screen.getByLabelText(/Nome Completo da Paciente/i), {
      target: { value: 'Mariana Silveira' },
    });
    fireEvent.change(screen.getByLabelText(/CPF \(Obrigatório CFM\)/i), {
      target: { value: '529.982.247-25' },
    });
    fireEvent.change(screen.getByLabelText(/Data de Nascimento/i), {
      target: { value: '1995-04-10' },
    });
    fireEvent.change(screen.getByLabelText(/WhatsApp para Receitas/i), {
      target: { value: '(11) 98765-4321' },
    });

    fireEvent.click(screen.getByLabelText(/Dipirona/i));
    fireEvent.click(screen.getByLabelText(/Sim, gestante/i));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar Agendamento/i }));

    await waitFor(() => {
      expect(patientApi.bookGuestAppointment).toHaveBeenCalledWith(
        expect.objectContaining({
          professionalId: 'doc-2',
          patientName: 'Mariana Silveira',
          cpf: '529.982.247-25',
          allergies: 'Dipirona',
          isPregnant: true,
        }),
      );
    });
  });
});
