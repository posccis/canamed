import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, History, Paperclip, Plus, ShieldAlert, Syringe } from 'lucide-react';
import {
  downloadDoctorVaccineAttachment,
  getDoctorPatientVaccines,
  isPatientOrigin,
  listDoctorVaccineAudit,
  markDoctorVaccineNotApplicable,
  normalizeVaccineCategory,
  normalizeValidationStatus,
  PatientVaccineCardItemDto,
  PatientVaccineCardResponse,
  PatientVaccineDoseDto,
  registerDoctorVaccineDose,
  requestDoctorVaccineCorrection,
  STATUS_SUMMARY_LABELS,
  updateDoctorVaccineDose,
  uploadDoctorVaccineAttachment,
  VaccineAuditEntryDto,
  VaccineStatusSummary,
  validateDoctorVaccineDose,
} from './vaccinesApi';

interface DoctorVaccinationPanelProps {
  patientId?: string;
  currentGestationalWeek?: number;
  isRhNegative?: boolean;
  onCardLoaded?: (card: PatientVaccineCardResponse | null) => void;
}

interface LegacyLocalVaccineItem {
  id: string;
  name: string;
  status: 'applied' | 'pending' | 'scheduled';
  appliedDate?: string;
  lot?: string;
}

const LEGACY_ID_TO_CODE: Record<string, string> = {
  dtpa: 'DTPA',
  flu: 'INFLUENZA',
  hepb: 'HEPATITE_B',
  covid: 'COVID_19',
  rsv: 'VSR',
};

const BADGE_CLASS: Record<VaccineStatusSummary, string> = {
  nao_informado: 'prenatal-card__vaccine-badge--none',
  pendente_avaliacao: 'prenatal-card__vaccine-badge--pending',
  registrado_paciente: 'prenatal-card__vaccine-badge--info',
  validado: 'prenatal-card__vaccine-badge--applied',
  requer_correcao: 'prenatal-card__vaccine-badge--danger',
  nao_aplicavel: 'prenatal-card__vaccine-badge--none',
};

function formatDateBr(isoDate: string | null): string {
  if (!isoDate) return 'Data não informada';
  const [y, m, d] = isoDate.split('-');
  return y && m && d ? `${d}/${m}/${y}` : isoDate;
}

export const DoctorVaccinationPanel: React.FC<DoctorVaccinationPanelProps> = ({
  patientId,
  currentGestationalWeek,
  isRhNegative,
  onCardLoaded,
}) => {
  const [card, setCard] = useState<PatientVaccineCardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'RoutinePregnant' | 'SpecialSituation' | 'ContraindicatedInPregnancy'>('RoutinePregnant');

  const [legacyItems, setLegacyItems] = useState<LegacyLocalVaccineItem[]>([]);
  const [migratingLegacy, setMigratingLegacy] = useState(false);

  const [auditOpen, setAuditOpen] = useState(false);
  const [auditEntries, setAuditEntries] = useState<VaccineAuditEntryDto[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const [doseModalOpen, setDoseModalOpen] = useState(false);
  const [editingDose, setEditingDose] = useState<PatientVaccineDoseDto | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>('');
  const [doseNumber, setDoseNumber] = useState<number>(1);
  const [doseLabel, setDoseLabel] = useState<string>('1ª Dose');
  const [applicationDate, setApplicationDate] = useState<string>('');
  const [isPrePregnancy, setIsPrePregnancy] = useState<boolean>(false);
  const [gestationalWeek, setGestationalWeek] = useState<string>('');
  const [applicationSite, setApplicationSite] = useState<string>('');
  const [healthUnit, setHealthUnit] = useState<string>('');
  const [batchNumber, setBatchNumber] = useState<string>('');
  const [manufacturer, setManufacturer] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [justification, setJustification] = useState<string>('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [actionModal, setActionModal] = useState<
    | { kind: 'correction'; doseId: string; title: string }
    | { kind: 'notApplicable'; vaccineCode: string; title: string }
    | null
  >(null);
  const [actionReason, setActionReason] = useState<string>('');

  const loadCard = useCallback(async () => {
    if (!patientId) {
      setCard(null);
      onCardLoaded?.(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getDoctorPatientVaccines(patientId);
      setCard(data);
      onCardLoaded?.(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar histórico de vacinação.');
    } finally {
      setLoading(false);
    }
  }, [patientId, onCardLoaded]);

  useEffect(() => {
    void loadCard();
  }, [loadCard]);

  useEffect(() => {
    if (!patientId) {
      setLegacyItems([]);
      return;
    }
    try {
      const key = `canamed_prenatal_vaccines_${patientId}`;
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as LegacyLocalVaccineItem[];
        const meaningful = Array.isArray(parsed)
          ? parsed.filter((v) => v.status === 'applied' && (v.appliedDate || v.lot))
          : [];
        if (meaningful.length > 0) {
          setLegacyItems(meaningful);
        } else {
          localStorage.removeItem(key);
          setLegacyItems([]);
        }
      } else {
        setLegacyItems([]);
      }
    } catch {
      setLegacyItems([]);
    }
  }, [patientId]);

  const handleMigrateLegacy = async () => {
    if (!patientId || legacyItems.length === 0) return;
    setMigratingLegacy(true);
    setError(null);
    try {
      for (const item of legacyItems) {
        const code = LEGACY_ID_TO_CODE[item.id];
        if (!code) continue;
        let parsedIsoDate: string | null = null;
        if (item.appliedDate && /^\d{2}\/\d{2}\/\d{4}$/.test(item.appliedDate.trim())) {
          const [d, m, y] = item.appliedDate.trim().split('/');
          parsedIsoDate = `${y}-${m}-${d}`;
        }
        await registerDoctorVaccineDose(patientId, {
          vaccineCode: code,
          medicalRecordId: null,
          doseNumber: 1,
          doseLabel: '1ª Dose (migrada)',
          applicationDate: parsedIsoDate,
          gestationalWeekAtApplication: currentGestationalWeek ?? null,
          isPrePregnancy: false,
          pregnancyReferenceDum: null,
          applicationSite: null,
          healthUnit: null,
          batchNumber: item.lot ?? null,
          manufacturer: null,
          notes: 'Migrado de registro local anterior do navegador.',
        });
      }
      localStorage.removeItem(`canamed_prenatal_vaccines_${patientId}`);
      setLegacyItems([]);
      await loadCard();
      setFeedback('Registros legados migrados para o prontuário no banco de dados.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao migrar registros legados.');
    } finally {
      setMigratingLegacy(false);
    }
  };

  const handleDiscardLegacy = () => {
    if (!patientId) return;
    localStorage.removeItem(`canamed_prenatal_vaccines_${patientId}`);
    setLegacyItems([]);
  };

  const handleOpenAudit = async () => {
    if (!patientId) return;
    setAuditOpen(true);
    setLoadingAudit(true);
    try {
      const entries = await listDoctorVaccineAudit(patientId);
      setAuditEntries(entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar trilha de auditoria.');
    } finally {
      setLoadingAudit(false);
    }
  };

  const openCreateDose = (item: PatientVaccineCardItemDto) => {
    const nextDose = item.doses.length + 1;
    const prePreg = normalizeVaccineCategory(item.vaccine.category) === 'ContraindicatedInPregnancy';
    setEditingDose(null);
    setSelectedCode(item.vaccine.code);
    setDoseNumber(nextDose);
    setDoseLabel(item.vaccine.activeRecommendation?.recommendedDosesCount === 1 ? 'Dose única' : `${nextDose}ª Dose`);
    setApplicationDate(new Date().toISOString().slice(0, 10));
    setIsPrePregnancy(prePreg);
    setGestationalWeek(!prePreg && currentGestationalWeek ? String(currentGestationalWeek) : '');
    setApplicationSite('');
    setHealthUnit('');
    setBatchNumber('');
    setManufacturer('');
    setNotes('');
    setJustification('');
    setAttachmentFile(null);
    setDoseModalOpen(true);
  };

  const openEditDose = (item: PatientVaccineCardItemDto, dose: PatientVaccineDoseDto) => {
    setEditingDose(dose);
    setSelectedCode(item.vaccine.code);
    setDoseNumber(dose.doseNumber);
    setDoseLabel(dose.doseLabel);
    setApplicationDate(dose.applicationDate ?? '');
    setIsPrePregnancy(dose.isPrePregnancy);
    setGestationalWeek(dose.gestationalWeekAtApplication !== null ? String(dose.gestationalWeekAtApplication) : '');
    setApplicationSite(dose.applicationSite ?? '');
    setHealthUnit(dose.healthUnit ?? '');
    setBatchNumber(dose.batchNumber ?? '');
    setManufacturer(dose.manufacturer ?? '');
    setNotes(dose.notes ?? '');
    setJustification('');
    setAttachmentFile(null);
    setDoseModalOpen(true);
  };

  const handleSaveDose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const parsedWeek = !isPrePregnancy && gestationalWeek.trim() !== '' ? Number(gestationalWeek) : null;
      let saved: PatientVaccineDoseDto;

      if (editingDose) {
        saved = await updateDoctorVaccineDose(patientId, editingDose.id, {
          doseNumber,
          doseLabel: doseLabel.trim() || `${doseNumber}ª Dose`,
          applicationDate: applicationDate || null,
          gestationalWeekAtApplication: parsedWeek,
          isPrePregnancy,
          applicationSite: applicationSite.trim() || null,
          healthUnit: healthUnit.trim() || null,
          batchNumber: batchNumber.trim() || null,
          manufacturer: manufacturer.trim() || null,
          notes: notes.trim() || null,
          validateAfterUpdate: true,
          validationNotes: 'Revisado e validado pela médica',
          justification: justification.trim() || 'Complementação/correção clínica durante atendimento',
        });
      } else {
        saved = await registerDoctorVaccineDose(patientId, {
          vaccineCode: selectedCode,
          medicalRecordId: null,
          doseNumber,
          doseLabel: doseLabel.trim() || `${doseNumber}ª Dose`,
          applicationDate: applicationDate || null,
          gestationalWeekAtApplication: parsedWeek,
          isPrePregnancy,
          pregnancyReferenceDum: card?.referenceDum ?? null,
          applicationSite: applicationSite.trim() || null,
          healthUnit: healthUnit.trim() || null,
          batchNumber: batchNumber.trim() || null,
          manufacturer: manufacturer.trim() || null,
          notes: notes.trim() || null,
        });
      }

      if (attachmentFile) {
        await uploadDoctorVaccineAttachment(patientId, saved.id, attachmentFile);
      }

      await loadCard();
      setDoseModalOpen(false);
      setFeedback(editingDose ? 'Dose atualizada e auditada.' : 'Vacina registrada e validada no prontuário.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a dose.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleValidateDose = async (doseId: string) => {
    if (!patientId) return;
    setError(null);
    try {
      await validateDoctorVaccineDose(patientId, doseId, 'Validado pela médica após conferência.');
      await loadCard();
      setFeedback('Registro da paciente validado com sucesso.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao validar dose.');
    }
  };

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId || !actionModal) return;
    setSubmitting(true);
    setError(null);
    try {
      if (actionModal.kind === 'correction') {
        await requestDoctorVaccineCorrection(patientId, actionModal.doseId, actionReason);
        setFeedback('Solicitação de correção enviada para a paciente.');
      } else {
        await markDoctorVaccineNotApplicable(patientId, actionModal.vaccineCode, actionReason);
        setFeedback('Vacina marcada como não aplicável com justificativa clínica.');
      }
      setActionModal(null);
      setActionReason('');
      await loadCard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao executar ação.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadAttachment = async (attachmentId: string, fileName: string) => {
    if (!patientId) return;
    try {
      const blob = await downloadDoctorVaccineAttachment(patientId, attachmentId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao baixar comprovante.');
    }
  };

  if (!patientId) {
    return (
      <div className="prenatal-card__vaccine-hero">
        <div className="prenatal-card__vaccine-hero-icon">
          <Syringe style={{ width: 22, height: 22 }} />
        </div>
        <div>
          <span className="prenatal-card__vaccine-hero-tag">Imunização Materno-Infantil</span>
          <h4 className="prenatal-card__vaccine-hero-title">Selecione uma paciente</h4>
          <p className="prenatal-card__vaccine-hero-desc">
            Selecione uma paciente para visualizar e gerenciar o Cartão de Vacinação do Pré-Natal.
          </p>
        </div>
      </div>
    );
  }

  const visibleItems = (card?.items ?? []).filter(
    (it) => normalizeVaccineCategory(it.vaccine.category) === activeCategory,
  );

  return (
    <div>
      {/* Hero Institucional */}
      <div className="prenatal-card__vaccine-hero" style={{ marginBottom: '1rem' }}>
        <div className="prenatal-card__vaccine-hero-icon">
          <Syringe style={{ width: 22, height: 22 }} />
        </div>
        <div style={{ flex: 1 }}>
          <div className="prenatal-card__vaccine-toolbar" style={{ marginBottom: '0.25rem' }}>
            <div>
              <span className="prenatal-card__vaccine-hero-tag">
                Calendário Nacional de Vacinação 2026 · Ministério da Saúde
              </span>
              <h4 className="prenatal-card__vaccine-hero-title">
                Carteira de Imunização da Gestante
              </h4>
            </div>
            <button
              type="button"
              onClick={() => void handleOpenAudit()}
              className="prenatal-card__btn-secondary"
            >
              <History style={{ width: 14, height: 14 }} />
              Histórico de auditoria
            </button>
          </div>
          <p className="prenatal-card__vaccine-hero-desc">
            Histórico unificado entre Portal da Paciente e Prontuário Médico, com validação clínica e rastreabilidade completa (Lei 13.787/2018).
          </p>
        </div>
      </div>

      {isRhNegative && (
        <div className="prenatal-card__vaccine-banner prenatal-card__vaccine-banner--danger">
          <span>
            <ShieldAlert style={{ width: 14, height: 14, display: 'inline', marginRight: 6, verticalAlign: 'text-bottom' }} />
            <strong>Paciente Rh Negativo:</strong> Avaliar profilaxia com Imunoglobulina Anti-D na 28ª semana se Coombs Indireto negativo.
          </span>
        </div>
      )}

      {legacyItems.length > 0 && (
        <div className="prenatal-card__vaccine-banner prenatal-card__vaccine-banner--warning">
          <span>
            Foram encontrados {legacyItems.length} registro(s) de vacinas salvos apenas no navegador local desta estação. Deseja migrá-los para o prontuário?
          </span>
          <div className="prenatal-card__dose-chips">
            <button
              type="button"
              disabled={migratingLegacy}
              onClick={() => void handleMigrateLegacy()}
              className="prenatal-card__btn-sm prenatal-card__btn-sm--primary"
            >
              {migratingLegacy ? 'Migrando...' : 'Migrar para o prontuário'}
            </button>
            <button
              type="button"
              onClick={handleDiscardLegacy}
              className="prenatal-card__btn-sm"
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {card && card.pendingReviewCount > 0 && (
        <div className="prenatal-card__vaccine-banner prenatal-card__vaccine-banner--warning">
          <strong>
            Há {card.pendingReviewCount} registro(s) informado(s) pela paciente aguardando validação clínica.
          </strong>
        </div>
      )}

      {feedback && (
        <div className="prenatal-card__vaccine-banner prenatal-card__vaccine-banner--success">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="prenatal-card__btn-sm">
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="prenatal-card__vaccine-banner prenatal-card__vaccine-banner--danger">
          <span>{error}</span>
        </div>
      )}

      {/* Sub-abas por Classificação */}
      <div className="prenatal-card__vaccine-subtabs">
        <button
          type="button"
          onClick={() => setActiveCategory('RoutinePregnant')}
          className={`prenatal-card__vaccine-subtab ${
            activeCategory === 'RoutinePregnant' ? 'prenatal-card__vaccine-subtab--active' : ''
          }`}
        >
          Calendário da Gestante
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('SpecialSituation')}
          className={`prenatal-card__vaccine-subtab ${
            activeCategory === 'SpecialSituation' ? 'prenatal-card__vaccine-subtab--active' : ''
          }`}
        >
          Situações Especiais
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('ContraindicatedInPregnancy')}
          className={`prenatal-card__vaccine-subtab ${
            activeCategory === 'ContraindicatedInPregnancy' ? 'prenatal-card__vaccine-subtab--danger-active' : ''
          }`}
        >
          Contraindicadas na Gestação
        </button>
      </div>

      {loading ? (
        <p style={{ fontSize: '0.8rem', color: 'var(--prenatal-brand-muted)', padding: '1rem 0' }}>
          Carregando vacinas do prontuário...
        </p>
      ) : (
        <div className="prenatal-card__vaccine-grid">
          {visibleItems.map((item) => (
            <div key={item.vaccine.id} className="prenatal-card__vaccine-card">
              <div>
                <div className="prenatal-card__vaccine-header">
                  <strong className="prenatal-card__vaccine-name">{item.vaccine.displayName}</strong>
                  <span className={`prenatal-card__vaccine-badge ${BADGE_CLASS[item.statusSummary]}`}>
                    {STATUS_SUMMARY_LABELS[item.statusSummary]}
                  </span>
                </div>
                <p className="prenatal-card__vaccine-target">
                  Previne: {item.vaccine.preventedDiseases}
                </p>
                <span className="prenatal-card__vaccine-window">
                  {item.vaccine.activeRecommendation?.recommendedScheme ?? item.vaccine.description}
                </span>

                {item.markedNotApplicable && (
                  <div className="prenatal-card__dose-item" style={{ marginBottom: '0.5rem' }}>
                    <strong>Não aplicável:</strong> {item.notApplicableJustification} ({item.notApplicableByProfessionalName})
                  </div>
                )}

                {item.doses.length > 0 && (
                  <div className="prenatal-card__dose-list">
                    {item.doses.map((dose) => {
                      const valStatus = normalizeValidationStatus(dose.validationStatus);
                      const fromPatient = isPatientOrigin(dose.origin);
                      return (
                        <div key={dose.id} className="prenatal-card__dose-item">
                          <div className="prenatal-card__dose-row">
                            <div className="prenatal-card__dose-chips">
                              <strong style={{ color: 'var(--prenatal-brand-deep)' }}>{dose.doseLabel}</strong>
                              <span style={{ color: 'var(--prenatal-brand-muted)' }}>
                                {formatDateBr(dose.applicationDate)}
                              </span>
                              <span className="prenatal-card__dose-chip">
                                {fromPatient ? 'Origem: Paciente' : 'Origem: Profissional'}
                              </span>
                              {dose.isPrePregnancy ? (
                                <span className="prenatal-card__dose-chip">Pré-gestacional</span>
                              ) : (
                                dose.gestationalWeekAtApplication !== null && (
                                  <span className="prenatal-card__dose-chip">
                                    {dose.gestationalWeekAtApplication}ª sem
                                  </span>
                                )
                              )}
                              <span
                                className={`prenatal-card__vaccine-badge ${
                                  valStatus === 'Validated'
                                    ? 'prenatal-card__vaccine-badge--applied'
                                    : valStatus === 'CorrectionRequired'
                                      ? 'prenatal-card__vaccine-badge--danger'
                                      : 'prenatal-card__vaccine-badge--pending'
                                }`}
                              >
                                {valStatus === 'Validated'
                                  ? 'Validado'
                                  : valStatus === 'CorrectionRequired'
                                    ? 'Requer correção'
                                    : 'Pendente'}
                              </span>
                            </div>
                          </div>

                          {(dose.healthUnit || dose.applicationSite || dose.batchNumber || dose.manufacturer || dose.notes) && (
                            <div style={{ color: 'var(--prenatal-brand-muted)', fontSize: '0.6875rem' }}>
                              {[
                                dose.healthUnit && `Unidade: ${dose.healthUnit}`,
                                dose.applicationSite && `Local: ${dose.applicationSite}`,
                                dose.batchNumber && `Lote: ${dose.batchNumber}`,
                                dose.manufacturer && `Fab.: ${dose.manufacturer}`,
                                dose.notes && `Obs.: ${dose.notes}`,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}

                          {dose.validatedByProfessionalName && (
                            <div style={{ color: 'var(--prenatal-status-success-text)', fontSize: '0.6875rem', fontWeight: 600 }}>
                              Validado por {dose.validatedByProfessionalName}
                              {dose.validatedAt ? ` em ${new Date(dose.validatedAt).toLocaleString('pt-BR')}` : ''}
                            </div>
                          )}

                          <div className="prenatal-card__dose-row">
                            <div className="prenatal-card__dose-chips">
                              {dose.attachments.map((att) => (
                                <button
                                  key={att.id}
                                  type="button"
                                  onClick={() => void handleDownloadAttachment(att.id, att.fileName)}
                                  className="prenatal-card__btn-sm"
                                >
                                  <Paperclip style={{ width: 11, height: 11 }} />
                                  {att.fileName}
                                </button>
                              ))}
                            </div>

                            <div className="prenatal-card__dose-chips">
                              {valStatus !== 'Validated' && (
                                <button
                                  type="button"
                                  onClick={() => void handleValidateDose(dose.id)}
                                  className="prenatal-card__btn-sm prenatal-card__btn-sm--success"
                                >
                                  <CheckCircle2 style={{ width: 11, height: 11 }} />
                                  Validar
                                </button>
                              )}
                              {valStatus !== 'CorrectionRequired' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionReason('');
                                    setActionModal({
                                      kind: 'correction',
                                      doseId: dose.id,
                                      title: `Solicitar correção — ${item.vaccine.displayName} (${dose.doseLabel})`,
                                    });
                                  }}
                                  className="prenatal-card__btn-sm prenatal-card__btn-sm--danger"
                                >
                                  Solicitar correção
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditDose(item, dose)}
                                className="prenatal-card__btn-sm"
                              >
                                Editar / Complementar
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="prenatal-card__vaccine-footer" style={{ marginTop: '0.75rem' }}>
                <span className="prenatal-card__vaccine-meta">
                  {item.doses.length === 0
                    ? 'Nenhuma dose registrada'
                    : `${item.doses.length} dose(s) registrada(s)`}
                </span>
                <div className="prenatal-card__vaccine-actions">
                  <button
                    type="button"
                    onClick={() => openCreateDose(item)}
                    className="prenatal-card__btn-sm prenatal-card__btn-sm--primary"
                  >
                    <Plus style={{ width: 12, height: 12 }} />
                    Registrar aplicação
                  </button>
                  {!item.markedNotApplicable && (
                    <button
                      type="button"
                      onClick={() => {
                        setActionReason('');
                        setActionModal({
                          kind: 'notApplicable',
                          vaccineCode: item.vaccine.code,
                          title: `Marcar ${item.vaccine.displayName} como Não Aplicável`,
                        });
                      }}
                      className="prenatal-card__btn-sm"
                    >
                      Não aplicável
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Alerta de Contraindicações */}
      <div className="prenatal-card__vaccine-alert" style={{ marginTop: '1rem' }}>
        <AlertTriangle style={{ width: 18, height: 18 }} />
        <div>
          <strong>Atenção às Contraindicações na Gestação:</strong> Vacinas de vírus vivos atenuados são contraindicadas na gravidez (<strong>Tríplice Viral, Varicela, HPV e Dengue</strong>; Febre Amarela apenas em alto risco epidemiológico). Utilize a aba correspondente para histórico prévio ou planejamento pós-parto.
        </div>
      </div>

      {/* Modal de Registro / Edição Médica */}
      {doseModalOpen && (
        <div className="prenatal-card__modal-overlay" role="dialog" aria-modal="true">
          <div className="prenatal-card__modal-dialog">
            <div className="prenatal-card__modal-header">
              <h4 className="prenatal-card__modal-title">
                <Syringe style={{ width: 18, height: 18, color: 'var(--prenatal-brand-primary)' }} />
                {editingDose ? 'Complementar / Corrigir Dose' : 'Registrar Aplicação de Vacina'}
              </h4>
              <button
                type="button"
                onClick={() => setDoseModalOpen(false)}
                className="prenatal-card__modal-close"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveDose} className="prenatal-card__form">
              <div className="prenatal-card__form-grid-2">
                <div className="prenatal-card__field">
                  <label className="prenatal-card__field-label">Número da dose *</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={doseNumber}
                    onChange={(e) => setDoseNumber(Number(e.target.value))}
                    className="prenatal-card__input"
                    required
                  />
                </div>
                <div className="prenatal-card__field">
                  <label className="prenatal-card__field-label">Rótulo da dose *</label>
                  <input
                    type="text"
                    value={doseLabel}
                    onChange={(e) => setDoseLabel(e.target.value)}
                    className="prenatal-card__input"
                    required
                  />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={isPrePregnancy}
                  onChange={(e) => setIsPrePregnancy(e.target.checked)}
                />
                Aplicada antes da gestação (histórico prévio)
              </label>

              <div className="prenatal-card__form-grid-2">
                <div className="prenatal-card__field">
                  <label className="prenatal-card__field-label">Data de aplicação</label>
                  <input
                    type="date"
                    value={applicationDate}
                    onChange={(e) => setApplicationDate(e.target.value)}
                    className="prenatal-card__input"
                  />
                </div>
                {!isPrePregnancy && (
                  <div className="prenatal-card__field">
                    <label className="prenatal-card__field-label">Semana gestacional</label>
                    <input
                      type="number"
                      min={0}
                      max={45}
                      value={gestationalWeek}
                      onChange={(e) => setGestationalWeek(e.target.value)}
                      className="prenatal-card__input"
                    />
                  </div>
                )}
              </div>

              <div className="prenatal-card__form-grid-2">
                <div className="prenatal-card__field">
                  <label className="prenatal-card__field-label">Local anatômico</label>
                  <input
                    type="text"
                    value={applicationSite}
                    onChange={(e) => setApplicationSite(e.target.value)}
                    placeholder="Ex: Deltoide esquerdo"
                    className="prenatal-card__input"
                  />
                </div>
                <div className="prenatal-card__field">
                  <label className="prenatal-card__field-label">Unidade de saúde</label>
                  <input
                    type="text"
                    value={healthUnit}
                    onChange={(e) => setHealthUnit(e.target.value)}
                    placeholder="Ex: Clínica Cana Med"
                    className="prenatal-card__input"
                  />
                </div>
              </div>

              <div className="prenatal-card__form-grid-2">
                <div className="prenatal-card__field">
                  <label className="prenatal-card__field-label">Lote</label>
                  <input
                    type="text"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    className="prenatal-card__input"
                  />
                </div>
                <div className="prenatal-card__field">
                  <label className="prenatal-card__field-label">Fabricante</label>
                  <input
                    type="text"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    className="prenatal-card__input"
                  />
                </div>
              </div>

              <div className="prenatal-card__field">
                <label className="prenatal-card__field-label">Observações clínicas</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="prenatal-card__input"
                />
              </div>

              {editingDose && (
                <div className="prenatal-card__field">
                  <label className="prenatal-card__field-label">Justificativa da alteração (auditoria) *</label>
                  <input
                    type="text"
                    value={justification}
                    onChange={(e) => setJustification(e.target.value)}
                    placeholder="Ex: Conferência de lote no cartão físico"
                    className="prenatal-card__input"
                    required
                  />
                </div>
              )}

              <div className="prenatal-card__field">
                <span className="prenatal-card__field-label">Anexar comprovante (opcional)</span>
                <label className="prenatal-card__file-dropzone">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                    <Paperclip style={{ width: 16, height: 16, color: 'var(--prenatal-brand-primary)', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--prenatal-brand-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {attachmentFile ? attachmentFile.name : 'Clique para selecionar PDF ou imagem'}
                    </span>
                  </div>
                  <span className="prenatal-card__btn-sm">
                    {attachmentFile ? 'Trocar' : 'Escolher arquivo'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                    onChange={(e) => setAttachmentFile(e.target.files?.[0] ?? null)}
                    className="prenatal-card__file-input-hidden"
                  />
                </label>
              </div>

              <div className="prenatal-card__modal-footer">
                <button
                  type="button"
                  onClick={() => setDoseModalOpen(false)}
                  className="prenatal-card__btn-secondary"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} className="prenatal-card__btn-primary">
                  {submitting ? 'Salvando...' : 'Salvar e validar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Solicitação de Correção / Não Aplicável */}
      {actionModal && (
        <div className="prenatal-card__modal-overlay" role="dialog" aria-modal="true">
          <div className="prenatal-card__modal-dialog">
            <div className="prenatal-card__modal-header">
              <h4 className="prenatal-card__modal-title">{actionModal.title}</h4>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="prenatal-card__modal-close"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmAction} className="prenatal-card__form">
              <div className="prenatal-card__field">
                <label className="prenatal-card__field-label">Motivo / Justificativa clínica *</label>
                <textarea
                  rows={3}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Informe o motivo / justificativa clínica..."
                  className="prenatal-card__input"
                  required
                />
              </div>
              <div className="prenatal-card__modal-footer">
                <button
                  type="button"
                  onClick={() => setActionModal(null)}
                  className="prenatal-card__btn-secondary"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} className="prenatal-card__btn-primary">
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Histórico de Auditoria */}
      {auditOpen && (
        <div className="prenatal-card__modal-overlay" role="dialog" aria-modal="true">
          <div className="prenatal-card__modal-dialog" style={{ maxWidth: 640 }}>
            <div className="prenatal-card__modal-header">
              <h4 className="prenatal-card__modal-title">
                <FileText style={{ width: 18, height: 18, color: 'var(--prenatal-brand-primary)' }} />
                Trilha de Auditoria Vacinal (Lei 13.787 / CFM)
              </h4>
              <button
                type="button"
                onClick={() => setAuditOpen(false)}
                className="prenatal-card__modal-close"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            {loadingAudit ? (
              <p style={{ fontSize: '0.8rem', color: 'var(--prenatal-brand-muted)' }}>Carregando eventos...</p>
            ) : auditEntries.length === 0 ? (
              <p style={{ fontSize: '0.8rem', color: 'var(--prenatal-brand-muted)' }}>
                Nenhum evento registrado até o momento.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '60vh', overflowY: 'auto' }}>
                {auditEntries.map((ev) => (
                  <div key={ev.id} className="prenatal-card__audit-item">
                    <div className="prenatal-card__dose-row">
                      <strong style={{ color: 'var(--prenatal-brand-deep)' }}>
                        {ev.vaccineDisplayName} — {ev.action}
                      </strong>
                      <span style={{ color: 'var(--prenatal-brand-muted)', fontSize: '0.6875rem' }}>
                        {new Date(ev.occurredAt).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <div style={{ color: 'var(--prenatal-brand-muted)' }}>
                      Autor: {ev.actorName} ({ev.actorType}{ev.professionalRegistration ? ` · ${ev.professionalRegistration}` : ''})
                    </div>
                    {ev.justification && (
                      <div style={{ color: 'var(--prenatal-brand-ink)' }}>
                        <strong>Justificativa:</strong> {ev.justification}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
