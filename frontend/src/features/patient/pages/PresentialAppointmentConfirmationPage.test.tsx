import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PresentialAppointmentConfirmationPage } from './PresentialAppointmentConfirmationPage';

describe('PresentialAppointmentConfirmationPage (Stitch Web)', () => {
  it('renderiza confirmação presencial, resumo do atendimento, orientações e ações', () => {
    render(
      <PresentialAppointmentConfirmationPage
        data={{
          doctorName: 'Dra. Beatriz Faria',
          doctorCrm: 'CRM-PE 184.220',
          clinicName: 'Unidade Recife',
          clinicAddress: 'Av. Agamenon Magalhães, 2615',
          startsAt: '2026-12-15T14:30:00Z',
          patientName: 'Mariana Silva Costa',
        }}
      />,
    );

    expect(
      screen.getByRole('heading', { name: /Agendamento Presencial Confirmado!/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Dra. Beatriz Faria')).toBeInTheDocument();
    expect(screen.getByText('Unidade Recife')).toBeInTheDocument();
    expect(screen.getByText('Mariana Silva Costa')).toBeInTheDocument();
    expect(screen.getByText(/Chegue com 15 minutos de antecedência/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Google Calendar/i })).toHaveAttribute(
      'href',
      expect.stringContaining('calendar.google.com/calendar/render'),
    );
    expect(screen.getByRole('button', { name: /iPhone \(\.ics\)/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Como chegar \(Google Maps\)/i })).toHaveAttribute(
      'href',
      expect.stringContaining('google.com/maps'),
    );
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('aciona onBackHome ao clicar em Voltar para a tela inicial', () => {
    const handleBack = vi.fn();
    render(<PresentialAppointmentConfirmationPage onBackHome={handleBack} />);

    fireEvent.click(screen.getByRole('button', { name: /Voltar para a tela inicial/i }));
    expect(handleBack).toHaveBeenCalledTimes(1);
  });
});
