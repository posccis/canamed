import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PatientVaccinationCard } from './PatientVaccinationCard';
import * as vaccinesApi from '../../medical/vaccinesApi';

vi.mock('../../medical/vaccinesApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../medical/vaccinesApi')>();
  return {
    ...actual,
    getPortalVaccinationCard: vi.fn(),
    registerPortalVaccineDose: vi.fn(),
    updatePortalVaccineDose: vi.fn(),
    uploadPortalVaccineAttachment: vi.fn(),
  };
});

describe('PatientVaccinationCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(vaccinesApi.getPortalVaccinationCard).mockResolvedValue({
      patientId: 'pat-1',
      patientName: 'Maria Silva',
      currentGestationalWeek: 24,
      referenceDum: '2026-04-01',
      totalDosesCount: 1,
      pendingReviewCount: 1,
      validatedCount: 0,
      correctionRequiredCount: 0,
      items: [
        {
          vaccine: {
            id: 'vac-dtpa',
            code: 'DTPA',
            officialName: 'Vacina dTpa',
            displayName: 'dTpa — Tríplice Bacteriana Acelular',
            acronym: 'dTpa',
            description: 'Proteção contra coqueluche',
            preventedDiseases: 'Difteria, Tétano e Coqueluche',
            category: 'RoutinePregnant',
            pregnancyClassification: 'Recommended',
            isActive: true,
            displayOrder: 1,
            activeRecommendation: {
              id: 'rec-1',
              calendarVersion: '2026.1',
              source: 'MS 2026',
              recommendedScheme: '1 dose a partir da 20ª semana, em cada gestação.',
              recommendedDosesCount: 1,
              minGestationalWeek: 20,
              maxGestationalWeek: null,
              intervalDays: null,
              recurrenceRule: 'PerPregnancy',
              clinicalGuidance: null,
              effectiveFrom: '2026-01-01',
              effectiveTo: null,
              isActive: true,
            },
          },
          patientVaccineRecordId: 'rec-pat-1',
          markedNotApplicable: false,
          notApplicableJustification: null,
          notApplicableByProfessionalName: null,
          notApplicableAt: null,
          statusSummary: 'pendente_avaliacao',
          doses: [
            {
              id: 'dose-1',
              patientVaccineRecordId: 'rec-pat-1',
              medicalRecordId: null,
              doseNumber: 1,
              doseLabel: 'Dose única',
              applicationDate: '2026-09-15',
              gestationalWeekAtApplication: 24,
              isPrePregnancy: false,
              pregnancyReferenceDum: '2026-04-01',
              applicationSite: 'Deltoide esquerdo',
              healthUnit: 'UBS Boa Viagem',
              batchNumber: 'L2026',
              manufacturer: 'Butantan',
              notes: null,
              origin: 'PatientReported',
              validationStatus: 'PendingReview',
              validatedByProfessionalId: null,
              validatedByProfessionalName: null,
              validatedAt: null,
              validationNotes: null,
              correctionReason: null,
              createdByActorName: 'Maria Silva',
              createdAt: '2026-09-15T12:00:00Z',
              updatedAt: '2026-09-15T12:00:00Z',
              attachments: [],
            },
          ],
        },
      ],
    });
  });

  it('exibe vacina do calendário com origem da paciente e status pendente de avaliação', async () => {
    render(<PatientVaccinationCard sessionToken="token-123" currentGestationalWeek={24} />);

    await waitFor(() => {
      expect(screen.getByText(/dTpa — Tríplice Bacteriana Acelular/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/Informada por você/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Pendente de avaliação/i).length).toBeGreaterThanOrEqual(1);
  });

  it('permite abrir o formulário, registrar nova dose e enviar para o backend', async () => {
    vi.mocked(vaccinesApi.registerPortalVaccineDose).mockResolvedValueOnce({
      id: 'dose-2',
      patientVaccineRecordId: 'rec-pat-1',
      medicalRecordId: null,
      doseNumber: 2,
      doseLabel: 'Dose única',
      applicationDate: '2026-09-20',
      gestationalWeekAtApplication: 24,
      isPrePregnancy: false,
      pregnancyReferenceDum: '2026-04-01',
      applicationSite: null,
      healthUnit: 'Clínica Cana Med',
      batchNumber: null,
      manufacturer: null,
      notes: null,
      origin: 'PatientReported',
      validationStatus: 'PendingReview',
      validatedByProfessionalId: null,
      validatedByProfessionalName: null,
      validatedAt: null,
      validationNotes: null,
      correctionReason: null,
      createdByActorName: 'Maria Silva',
      createdAt: '2026-09-20T12:00:00Z',
      updatedAt: '2026-09-20T12:00:00Z',
      attachments: [],
    });

    render(<PatientVaccinationCard sessionToken="token-123" currentGestationalWeek={24} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Registrar vacina/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Registrar vacina/i }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar registro/i }));

    await waitFor(() => {
      expect(vaccinesApi.registerPortalVaccineDose).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Vacina registrada com sucesso e enviada para avaliação da médica/i)).toBeInTheDocument();
    });
  });

  it('exibe erro real da API e não mostra sucesso em caso de falha', async () => {
    vi.mocked(vaccinesApi.registerPortalVaccineDose).mockRejectedValueOnce(new Error('Falha de rede simulada'));

    render(<PatientVaccinationCard sessionToken="token-123" currentGestationalWeek={24} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Registrar vacina/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Registrar vacina/i }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar registro/i }));

    await waitFor(() => {
      expect(screen.getByText(/Falha de rede simulada/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Vacina registrada com sucesso/i)).not.toBeInTheDocument();
  });

  it('abre o modal de registro ao clicar diretamente no card da vacina', async () => {
    render(<PatientVaccinationCard sessionToken="token-123" currentGestationalWeek={24} />);

    const cardBtn = await screen.findByRole('button', { name: /Registrar dose para dTpa/i });
    fireEvent.click(cardBtn);

    expect(screen.getByRole('dialog', { name: /Registrar vacina/i })).toBeInTheDocument();
  });
});
