import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  downloadPortalVaccineAttachment,
  getPortalVaccinationCard,
  isPatientOrigin,
  normalizeVaccineCategory,
  normalizeValidationStatus,
  PatientVaccineCardItemDto,
  PatientVaccineCardResponse,
  PatientVaccineDoseDto,
  registerPortalVaccineDose,
  STATUS_SUMMARY_LABELS,
  updatePortalVaccineDose,
  uploadPortalVaccineAttachment,
  VaccineStatusSummary,
} from '../../medical/vaccinesApi';

interface PatientVaccinationCardProps {
  sessionToken?: string;
  currentGestationalWeek?: number;
}

const STATUS_BADGE_STYLES: Record<VaccineStatusSummary, string> = {
  nao_informado: 'bg-slate-100 text-slate-600 border-slate-200',
  pendente_avaliacao: 'bg-amber-50 text-amber-800 border-amber-200',
  registrado_paciente: 'bg-sky-50 text-sky-800 border-sky-200',
  validado: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  requer_correcao: 'bg-rose-50 text-rose-800 border-rose-200',
  nao_aplicavel: 'bg-slate-100 text-slate-500 border-slate-200',
};

function formatDateBr(isoDate: string | null): string {
  if (!isoDate) return 'Data não informada';
  const [y, m, d] = isoDate.split('-');
  return y && m && d ? `${d}/${m}/${y}` : isoDate;
}

export const PatientVaccinationCard: React.FC<PatientVaccinationCardProps> = ({
  sessionToken,
  currentGestationalWeek,
}) => {
  const [card, setCard] = useState<PatientVaccineCardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'RoutinePregnant' | 'SpecialSituation' | 'ContraindicatedInPregnancy'>('RoutinePregnant');

  // Modal de cadastro/edição
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDose, setEditingDose] = useState<PatientVaccineDoseDto | null>(null);
  const [selectedVaccineCode, setSelectedVaccineCode] = useState<string>('');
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
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadCard = useCallback(async () => {
    if (!sessionToken) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getPortalVaccinationCard(sessionToken);
      setCard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar o cartão de vacinação.');
    } finally {
      setLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    void loadCard();
  }, [loadCard]);

  const filteredItems = useMemo(() => {
    if (!card) return [];
    return card.items.filter((item) => normalizeVaccineCategory(item.vaccine.category) === activeCategory);
  }, [card, activeCategory]);

  const openCreateModal = (item?: PatientVaccineCardItemDto) => {
    const firstRoutine = card?.items[0];
    const target = item ?? firstRoutine;
    if (!target) return;

    const nextDoseNum = target.doses.length + 1;
    const prePregDefault = normalizeVaccineCategory(target.vaccine.category) === 'ContraindicatedInPregnancy';

    setEditingDose(null);
    setSelectedVaccineCode(target.vaccine.code);
    setDoseNumber(nextDoseNum);
    setDoseLabel(
      target.vaccine.activeRecommendation?.recommendedDosesCount === 1
        ? 'Dose única'
        : `${nextDoseNum}ª Dose`,
    );
    setApplicationDate('');
    setIsPrePregnancy(prePregDefault);
    setGestationalWeek(
      !prePregDefault && (currentGestationalWeek ?? card?.currentGestationalWeek)
        ? String(currentGestationalWeek ?? card?.currentGestationalWeek)
        : '',
    );
    setApplicationSite('');
    setHealthUnit('');
    setBatchNumber('');
    setManufacturer('');
    setNotes('');
    setAttachmentFile(null);
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: PatientVaccineCardItemDto, dose: PatientVaccineDoseDto) => {
    setEditingDose(dose);
    setSelectedVaccineCode(item.vaccine.code);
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
    setAttachmentFile(null);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken) return;
    setSubmitting(true);
    setModalError(null);
    setFeedback(null);

    try {
      const parsedWeek = !isPrePregnancy && gestationalWeek.trim() !== '' ? Number(gestationalWeek) : null;
      let savedDose: PatientVaccineDoseDto;

      if (editingDose) {
        savedDose = await updatePortalVaccineDose(sessionToken, editingDose.id, {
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
        });
      } else {
        savedDose = await registerPortalVaccineDose(sessionToken, {
          vaccineCode: selectedVaccineCode,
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
        await uploadPortalVaccineAttachment(sessionToken, savedDose.id, attachmentFile);
      }

      await loadCard();
      setIsModalOpen(false);
      setFeedback(
        editingDose
          ? 'Registro atualizado e enviado para avaliação da equipe médica.'
          : 'Vacina registrada com sucesso e enviada para avaliação da médica.',
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Erro ao salvar registro de vacina.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadAttachment = async (attachmentId: string, fileName: string) => {
    if (!sessionToken) return;
    try {
      const blob = await downloadPortalVaccineAttachment(sessionToken, attachmentId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível baixar o comprovante.');
    }
  };

  if (!sessionToken) {
    return (
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined text-[#852A91] text-[22px]">vaccines</span>
          <div>
            <h3 className="text-base font-bold text-[#1E293B]">Cartão de Vacinação do Pré-Natal</h3>
            <p className="text-xs text-[#64748B] mt-1">
              Acesse sua conta no Portal da Paciente para visualizar seu calendário vacinal oficial, registrar doses recebidas e enviar comprovantes.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#852A91] text-[20px]">vaccines</span>
            Cartão de Vacinação do Pré-Natal
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Referência: Calendário Nacional de Vacinação 2026 (Ministério da Saúde). Registros informados passam por validação médica.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          disabled={!card || card.items.length === 0}
          className="px-3.5 py-2 rounded-xl bg-[#852A91] text-white text-xs font-bold hover:bg-[#6F217B] active:scale-95 transition-all flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[16px]">add_circle</span>
          Registrar vacina
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold ml-3">✕</button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}

      {card && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2.5">
            <p className="text-lg font-extrabold text-emerald-700">{card.validatedCount}</p>
            <p className="text-[11px] text-emerald-800 font-medium">Validadas</p>
          </div>
          <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-2.5">
            <p className="text-lg font-extrabold text-amber-700">{card.pendingReviewCount}</p>
            <p className="text-[11px] text-amber-800 font-medium">Pendentes</p>
          </div>
          <div className="rounded-xl bg-rose-50/70 border border-rose-100 p-2.5">
            <p className="text-lg font-extrabold text-rose-700">{card.correctionRequiredCount}</p>
            <p className="text-[11px] text-rose-800 font-medium">Correção</p>
          </div>
        </div>
      )}

      {/* Abas por classificação */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveCategory('RoutinePregnant')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
            activeCategory === 'RoutinePregnant'
              ? 'bg-[#F7ECF8] text-[#852A91]'
              : 'text-[#64748B] hover:bg-slate-100'
          }`}
        >
          Calendário da Gestante
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('SpecialSituation')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
            activeCategory === 'SpecialSituation'
              ? 'bg-[#F7ECF8] text-[#852A91]'
              : 'text-[#64748B] hover:bg-slate-100'
          }`}
        >
          Situações Especiais
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('ContraindicatedInPregnancy')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
            activeCategory === 'ContraindicatedInPregnancy'
              ? 'bg-rose-50 text-rose-700'
              : 'text-[#64748B] hover:bg-slate-100'
          }`}
        >
          Contraindicadas na Gestação
        </button>
      </div>

      {activeCategory === 'SpecialSituation' && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
          Vacinas em situações especiais têm indicação condicionada à avaliação médica e ao contexto clínico/epidemiológico.
        </div>
      )}

      {activeCategory === 'ContraindicatedInPregnancy' && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900">
          Estas vacinas <strong>não são recomendadas durante a gestação</strong>. Utilize esta seção apenas para registrar doses recebidas antes da gravidez ou acompanhar orientações para o pós-parto.
        </div>
      )}

      {loading ? (
        <p className="text-xs text-[#64748B] py-4 text-center">Carregando calendário de vacinação...</p>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const rec = item.vaccine.activeRecommendation;
            return (
              <div
                key={item.vaccine.id}
                role="button"
                tabIndex={0}
                onClick={() => openCreateModal(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openCreateModal(item);
                  }
                }}
                aria-label={`Registrar dose para ${item.vaccine.displayName}`}
                className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50 space-y-2.5 cursor-pointer hover:border-[#852A91]/50 hover:bg-[#FAF5FB]/60 active:scale-[0.99] transition-all"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-[#1E293B]">{item.vaccine.displayName}</h4>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGE_STYLES[item.statusSummary]}`}
                      >
                        {STATUS_SUMMARY_LABELS[item.statusSummary]}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Previne: {item.vaccine.preventedDiseases}
                    </p>
                  </div>

                  <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[#852A91] text-[11px] font-bold">
                    + Registrar dose
                  </span>
                </div>

                {rec && (
                  <div className="text-xs text-[#475569] bg-white rounded-lg p-2.5 border border-slate-100 space-y-1">
                    <p>
                      <strong className="text-[#1E293B]">Recomendação:</strong> {rec.recommendedScheme}
                    </p>
                    <div className="flex flex-wrap gap-3 text-[11px] text-[#64748B]">
                      {rec.minGestationalWeek !== null && (
                        <span>Semana recomendada: a partir da {rec.minGestationalWeek}ª sem</span>
                      )}
                      {rec.recommendedDosesCount !== null && (
                        <span>Doses previstas: {rec.recommendedDosesCount}</span>
                      )}
                    </div>
                  </div>
                )}

                {item.markedNotApplicable && (
                  <div className="text-xs text-slate-600 bg-slate-100 rounded-lg p-2.5">
                    <strong>Avaliação profissional (Não aplicável):</strong> {item.notApplicableJustification}
                  </div>
                )}

                {item.doses.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {item.doses.map((dose) => {
                      const valStatus = normalizeValidationStatus(dose.validationStatus);
                      const fromPatient = isPatientOrigin(dose.origin);
                      const canEdit = fromPatient && (valStatus === 'PendingReview' || valStatus === 'CorrectionRequired');

                      return (
                        <div
                          key={dose.id}
                          className="rounded-lg bg-white border border-slate-200 p-2.5 text-xs space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[#1E293B]">{dose.doseLabel}</span>
                              <span className="text-[#64748B]">• {formatDateBr(dose.applicationDate)}</span>
                              {dose.isPrePregnancy ? (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                                  Pré-gestacional
                                </span>
                              ) : (
                                dose.gestationalWeekAtApplication !== null && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#F7ECF8] text-[10px] font-semibold text-[#852A91]">
                                    {dose.gestationalWeekAtApplication}ª sem
                                  </span>
                                )
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                {fromPatient ? 'Informada por você' : 'Registrada pela clínica'}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                  valStatus === 'Validated'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : valStatus === 'CorrectionRequired'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {valStatus === 'Validated'
                                  ? 'Validada'
                                  : valStatus === 'CorrectionRequired'
                                    ? 'Requer correção'
                                    : 'Pendente de avaliação'}
                              </span>
                            </div>
                          </div>

                          {(dose.healthUnit || dose.applicationSite || dose.batchNumber || dose.manufacturer) && (
                            <p className="text-[11px] text-[#64748B]">
                              {[
                                dose.healthUnit && `Unidade: ${dose.healthUnit}`,
                                dose.applicationSite && `Local: ${dose.applicationSite}`,
                                dose.batchNumber && `Lote: ${dose.batchNumber}`,
                                dose.manufacturer && `Fab.: ${dose.manufacturer}`,
                              ]
                                .filter(Boolean)
                                .join(' • ')}
                            </p>
                          )}

                          {dose.correctionReason && valStatus === 'CorrectionRequired' && (
                            <p className="text-[11px] text-rose-700 bg-rose-50 rounded px-2 py-1">
                              <strong>Solicitação da médica:</strong> {dose.correctionReason}
                            </p>
                          )}

                          {dose.validatedByProfessionalName && valStatus === 'Validated' && (
                            <p className="text-[11px] text-emerald-700">
                              Validado por {dose.validatedByProfessionalName}
                              {dose.validatedAt ? ` em ${new Date(dose.validatedAt).toLocaleDateString('pt-BR')}` : ''}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex flex-wrap gap-1.5">
                              {dose.attachments.map((att) => (
                                <button
                                  key={att.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDownloadAttachment(att.id, att.fileName);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[11px] text-[#1E293B] font-medium"
                                >
                                  <span className="material-symbols-outlined text-[14px]">attach_file</span>
                                  {att.fileName}
                                </button>
                              ))}
                            </div>

                            {canEdit && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(item, dose);
                                }}
                                className="text-[11px] font-bold text-[#852A91] hover:underline"
                              >
                                Editar / Anexar comprovante
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Cadastro / Edição */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/50 flex items-center justify-center p-4 pb-20 sm:pb-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingDose ? 'Editar registro de vacina' : 'Registrar vacina'}
        >
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[82vh] sm:max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 flex-shrink-0">
              <h4 className="text-base font-bold text-[#1E293B]">
                {editingDose ? 'Editar registro de vacina' : 'Registrar vacina recebida'}
              </h4>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                {modalError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                    {modalError}
                  </div>
                )}
              {!editingDose && card && (
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">Vacina</label>
                  <select
                    value={selectedVaccineCode}
                    onChange={(e) => setSelectedVaccineCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  >
                    {card.items.map((it) => (
                      <option key={it.vaccine.code} value={it.vaccine.code}>
                        {it.vaccine.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">Número da dose</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={doseNumber}
                    onChange={(e) => setDoseNumber(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">Descrição da dose</label>
                  <input
                    type="text"
                    value={doseLabel}
                    onChange={(e) => setDoseLabel(e.target.value)}
                    placeholder="Ex: 1ª Dose, Dose única"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 py-1">
                <input
                  id="pre-pregnancy-toggle"
                  type="checkbox"
                  checked={isPrePregnancy}
                  onChange={(e) => setIsPrePregnancy(e.target.checked)}
                />
                <label htmlFor="pre-pregnancy-toggle" className="text-xs font-medium text-[#1E293B]">
                  Recebida antes da gestação (histórico vacinal prévio)
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">Data de aplicação</label>
                  <input
                    type="date"
                    value={applicationDate}
                    onChange={(e) => setApplicationDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {!isPrePregnancy && (
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">Semana gestacional</label>
                    <input
                      type="number"
                      min={0}
                      max={45}
                      value={gestationalWeek}
                      onChange={(e) => setGestationalWeek(e.target.value)}
                      placeholder="Ex: 24"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">Local de aplicação</label>
                  <input
                    type="text"
                    value={applicationSite}
                    onChange={(e) => setApplicationSite(e.target.value)}
                    placeholder="Ex: Deltoide esquerdo"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">Unidade de saúde</label>
                  <input
                    type="text"
                    value={healthUnit}
                    onChange={(e) => setHealthUnit(e.target.value)}
                    placeholder="Ex: UBS / Clínica"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">Lote (se disponível)</label>
                  <input
                    type="text"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    placeholder="Ex: L2026A"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">Fabricante (se disponível)</label>
                  <input
                    type="text"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    placeholder="Ex: Butantan / GSK"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">Observações</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Informações adicionais sobre a aplicação"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <span className="block text-xs font-bold text-[#1E293B] mb-1.5">
                  Comprovante ou foto do cartão (PDF, PNG, JPG, WEBP — máx. 15 MB)
                </span>
                <label className="flex items-center justify-between gap-3 rounded-xl border-2 border-dashed border-[#B77AD8] bg-[#FAF5FB] px-3.5 py-3 cursor-pointer hover:bg-[#F7ECF8] transition-colors">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-lg bg-white border border-[#E9D5FF] flex items-center justify-center text-[#852A91] flex-shrink-0">
                      <span className="material-symbols-outlined text-[20px]">upload_file</span>
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1E293B] truncate">
                        {attachmentFile ? attachmentFile.name : 'Toque para anexar comprovante'}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {attachmentFile
                          ? `${(attachmentFile.size / 1024).toFixed(0)} KB selecionado`
                          : 'Foto do cartão de vacina ou PDF'}
                      </p>
                    </div>
                  </div>
                  {attachmentFile ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setAttachmentFile(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 text-[11px] font-bold flex-shrink-0"
                    >
                      Remover
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E9D5FF] text-[#852A91] text-[11px] font-bold flex-shrink-0">
                      Escolher
                    </span>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                    onChange={(e) => setAttachmentFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                </label>
              </div>

              </div>

              <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-slate-200 bg-white flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#852A91] text-white text-xs font-bold hover:bg-[#6F217B] disabled:opacity-50"
                >
                  {submitting ? 'Salvando...' : 'Salvar registro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
