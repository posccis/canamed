import { apiGet, apiGetBlob, apiPost, apiPostForm, apiPut } from '../../api/client';

export type VaccineCategory = 'RoutinePregnant' | 'SpecialSituation' | 'ContraindicatedInPregnancy' | number;
export type PregnancyVaccineClassification =
  | 'Recommended'
  | 'RiskBenefitEvaluation'
  | 'SpecialClinicalIndication'
  | 'Contraindicated'
  | number;
export type VaccineRecurrenceRule =
  | 'OncePerLifetimeOrHistory'
  | 'PerPregnancy'
  | 'PerSeason'
  | 'RiskEvaluation'
  | 'Contraindicated'
  | number;
export type VaccineRecordOrigin = 'PatientReported' | 'ProfessionalRecorded' | number;
export type VaccineValidationStatus = 'PendingReview' | 'Validated' | 'CorrectionRequired' | 'NotApplicable' | number;

export type VaccineStatusSummary =
  | 'nao_informado'
  | 'pendente_avaliacao'
  | 'registrado_paciente'
  | 'validado'
  | 'requer_correcao'
  | 'nao_aplicavel';

export interface VaccineRecommendationDto {
  id: string;
  calendarVersion: string;
  source: string;
  recommendedScheme: string;
  recommendedDosesCount: number | null;
  minGestationalWeek: number | null;
  maxGestationalWeek: number | null;
  intervalDays: number | null;
  recurrenceRule: VaccineRecurrenceRule;
  clinicalGuidance: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
}

export interface VaccineCatalogItemDto {
  id: string;
  code: string;
  officialName: string;
  displayName: string;
  acronym: string;
  description: string;
  preventedDiseases: string;
  category: VaccineCategory;
  pregnancyClassification: PregnancyVaccineClassification;
  isActive: boolean;
  displayOrder: number;
  activeRecommendation: VaccineRecommendationDto | null;
}

export interface VaccineAttachmentDto {
  id: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  uploadedByActorType: string;
  uploadedByActorName: string;
  createdAt: string;
}

export interface PatientVaccineDoseDto {
  id: string;
  patientVaccineRecordId: string;
  medicalRecordId: string | null;
  doseNumber: number;
  doseLabel: string;
  applicationDate: string | null;
  gestationalWeekAtApplication: number | null;
  isPrePregnancy: boolean;
  pregnancyReferenceDum: string | null;
  applicationSite: string | null;
  healthUnit: string | null;
  batchNumber: string | null;
  manufacturer: string | null;
  notes: string | null;
  origin: VaccineRecordOrigin;
  validationStatus: VaccineValidationStatus;
  validatedByProfessionalId: string | null;
  validatedByProfessionalName: string | null;
  validatedAt: string | null;
  validationNotes: string | null;
  correctionReason: string | null;
  createdByActorName: string;
  createdAt: string;
  updatedAt: string;
  attachments: VaccineAttachmentDto[];
}

export interface PatientVaccineCardItemDto {
  vaccine: VaccineCatalogItemDto;
  patientVaccineRecordId: string | null;
  markedNotApplicable: boolean;
  notApplicableJustification: string | null;
  notApplicableByProfessionalName: string | null;
  notApplicableAt: string | null;
  statusSummary: VaccineStatusSummary;
  doses: PatientVaccineDoseDto[];
}

export interface PatientVaccineCardResponse {
  patientId: string;
  patientName: string;
  currentGestationalWeek: number | null;
  referenceDum: string | null;
  totalDosesCount: number;
  pendingReviewCount: number;
  validatedCount: number;
  correctionRequiredCount: number;
  items: PatientVaccineCardItemDto[];
}

export interface VaccineAuditEntryDto {
  id: string;
  patientVaccineRecordId: string;
  patientVaccineDoseId: string | null;
  vaccineCode: string;
  vaccineDisplayName: string;
  action: string;
  actorType: string;
  actorId: string;
  actorName: string;
  professionalRegistration: string | null;
  justification: string | null;
  occurredAt: string;
}

export interface RegisterPatientVaccineDoseRequest {
  vaccineCode: string;
  doseNumber: number;
  doseLabel: string;
  applicationDate: string | null;
  gestationalWeekAtApplication: number | null;
  isPrePregnancy: boolean;
  pregnancyReferenceDum: string | null;
  applicationSite: string | null;
  healthUnit: string | null;
  batchNumber: string | null;
  manufacturer: string | null;
  notes: string | null;
}

export interface UpdatePatientVaccineDoseRequest {
  doseNumber: number;
  doseLabel: string;
  applicationDate: string | null;
  gestationalWeekAtApplication: number | null;
  isPrePregnancy: boolean;
  applicationSite: string | null;
  healthUnit: string | null;
  batchNumber: string | null;
  manufacturer: string | null;
  notes: string | null;
}

export interface RegisterProfessionalVaccineDoseRequest extends RegisterPatientVaccineDoseRequest {
  medicalRecordId: string | null;
}

export interface UpdateProfessionalVaccineDoseRequest extends UpdatePatientVaccineDoseRequest {
  validateAfterUpdate: boolean;
  validationNotes: string | null;
  justification: string;
}

export function normalizeVaccineCategory(cat: VaccineCategory): 'RoutinePregnant' | 'SpecialSituation' | 'ContraindicatedInPregnancy' {
  if (cat === 1 || cat === 'RoutinePregnant') return 'RoutinePregnant';
  if (cat === 2 || cat === 'SpecialSituation') return 'SpecialSituation';
  return 'ContraindicatedInPregnancy';
}

export function isPatientOrigin(origin: VaccineRecordOrigin): boolean {
  return origin === 1 || origin === 'PatientReported';
}

export function normalizeValidationStatus(
  status: VaccineValidationStatus,
): 'PendingReview' | 'Validated' | 'CorrectionRequired' | 'NotApplicable' {
  if (status === 2 || status === 'Validated') return 'Validated';
  if (status === 3 || status === 'CorrectionRequired') return 'CorrectionRequired';
  if (status === 4 || status === 'NotApplicable') return 'NotApplicable';
  return 'PendingReview';
}

export const STATUS_SUMMARY_LABELS: Record<VaccineStatusSummary, string> = {
  nao_informado: 'Não informado',
  pendente_avaliacao: 'Pendente de avaliação',
  registrado_paciente: 'Registrado pela paciente',
  validado: 'Validado pelo profissional',
  requer_correcao: 'Requer correção',
  nao_aplicavel: 'Não aplicável',
};

// --- Catálogo ---
export function listVaccineCatalog(params?: { category?: string; gestationalWeek?: number }): Promise<VaccineCatalogItemDto[]> {
  const qs = new URLSearchParams();
  if (params?.category) qs.set('category', params.category);
  if (params?.gestationalWeek !== undefined) qs.set('gestationalWeek', String(params.gestationalWeek));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiGet<VaccineCatalogItemDto[]>(`/vaccines/catalog${suffix}`);
}

// --- Visão Médica ---
export function getDoctorPatientVaccines(patientId: string): Promise<PatientVaccineCardResponse> {
  return apiGet<PatientVaccineCardResponse>(`/patients/${patientId}/vaccines`);
}

export function registerDoctorVaccineDose(
  patientId: string,
  request: RegisterProfessionalVaccineDoseRequest,
): Promise<PatientVaccineDoseDto> {
  return apiPost<PatientVaccineDoseDto>(`/patients/${patientId}/vaccines/doses`, request);
}

export function updateDoctorVaccineDose(
  patientId: string,
  doseId: string,
  request: UpdateProfessionalVaccineDoseRequest,
): Promise<PatientVaccineDoseDto> {
  return apiPut<PatientVaccineDoseDto>(`/patients/${patientId}/vaccines/doses/${doseId}`, request);
}

export function validateDoctorVaccineDose(
  patientId: string,
  doseId: string,
  validationNotes?: string,
): Promise<PatientVaccineDoseDto> {
  return apiPost<PatientVaccineDoseDto>(`/patients/${patientId}/vaccines/doses/${doseId}/validate`, {
    validationNotes: validationNotes || null,
  });
}

export function requestDoctorVaccineCorrection(
  patientId: string,
  doseId: string,
  reason: string,
): Promise<PatientVaccineDoseDto> {
  return apiPost<PatientVaccineDoseDto>(`/patients/${patientId}/vaccines/doses/${doseId}/request-correction`, { reason });
}

export function markDoctorVaccineNotApplicable(
  patientId: string,
  vaccineCode: string,
  justification: string,
): Promise<PatientVaccineCardItemDto> {
  return apiPost<PatientVaccineCardItemDto>(`/patients/${patientId}/vaccines/${encodeURIComponent(vaccineCode)}/not-applicable`, {
    justification,
  });
}

export function uploadDoctorVaccineAttachment(
  patientId: string,
  doseId: string,
  file: File,
): Promise<VaccineAttachmentDto> {
  const form = new FormData();
  form.append('file', file);
  return apiPostForm<VaccineAttachmentDto>(`/patients/${patientId}/vaccines/doses/${doseId}/attachments`, form);
}

export function downloadDoctorVaccineAttachment(patientId: string, attachmentId: string): Promise<Blob> {
  return apiGetBlob(`/patients/${patientId}/vaccines/attachments/${attachmentId}`);
}

export function listDoctorVaccineAudit(patientId: string): Promise<VaccineAuditEntryDto[]> {
  return apiGet<VaccineAuditEntryDto[]>(`/patients/${patientId}/vaccines/audit`);
}

// --- Portal da Paciente ---
export function getPortalVaccinationCard(sessionToken: string): Promise<PatientVaccineCardResponse> {
  return apiGet<PatientVaccineCardResponse>('/portal/vaccines', undefined, { 'X-Patient-Token': sessionToken });
}

export function registerPortalVaccineDose(
  sessionToken: string,
  request: RegisterPatientVaccineDoseRequest,
): Promise<PatientVaccineDoseDto> {
  return apiPost<PatientVaccineDoseDto>('/portal/vaccines/doses', request, undefined, { 'X-Patient-Token': sessionToken });
}

export function updatePortalVaccineDose(
  sessionToken: string,
  doseId: string,
  request: UpdatePatientVaccineDoseRequest,
): Promise<PatientVaccineDoseDto> {
  return apiPut<PatientVaccineDoseDto>(`/portal/vaccines/doses/${doseId}`, request, undefined, {
    'X-Patient-Token': sessionToken,
  });
}

export function uploadPortalVaccineAttachment(
  sessionToken: string,
  doseId: string,
  file: File,
): Promise<VaccineAttachmentDto> {
  const form = new FormData();
  form.append('file', file);
  return apiPostForm<VaccineAttachmentDto>(
    `/portal/vaccines/doses/${doseId}/attachments`,
    form,
    undefined,
    { 'X-Patient-Token': sessionToken },
  );
}

export function downloadPortalVaccineAttachment(sessionToken: string, attachmentId: string): Promise<Blob> {
  return apiGetBlob(`/portal/vaccines/attachments/${attachmentId}`, undefined, { 'X-Patient-Token': sessionToken });
}
