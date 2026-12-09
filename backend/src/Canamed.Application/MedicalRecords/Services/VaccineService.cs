using System.Security.Cryptography;
using System.Text.Json;
using Canamed.Application.Abstractions;
using Canamed.Application.Catalog;
using Canamed.Application.Identity;
using Canamed.Application.Portal;
using Canamed.Domain.Auditing;
using Canamed.Domain.MedicalRecords;

namespace Canamed.Application.MedicalRecords.Services;

/// <summary>
/// Caso de uso central do Cartão de Vacinação do Pré-Natal (SPEC-0040).
/// Compartilhado entre Portal da Paciente e Prontuário Médico com isolamento multi-tenant,
/// controle de autoria/validação e trilha de auditoria imutável.
/// </summary>
public sealed class VaccineService(
    IVaccineRepository vaccineRepository,
    IMedicalRecordRepository medicalRecordRepository,
    ICatalogRepository catalogRepository,
    IPortalRepository portalRepository,
    IAuditRepository auditRepository,
    IFileStorage fileStorage,
    IUnitOfWork unitOfWork,
    ICurrentActorAccessor actorAccessor,
    TimeProvider timeProvider)
{
    public const long MaxAttachmentBytes = 15 * 1024 * 1024; // 15 MB

    private static readonly HashSet<string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "application/pdf",
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp"
    };

    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf",
        ".png",
        ".jpg",
        ".jpeg",
        ".webp"
    };

    // --- CATÁLOGO ---

    public async Task<IReadOnlyList<VaccineCatalogItemDto>> ListCatalogAsync(
        VaccineCategory? category,
        int? gestationalWeek,
        bool includeInactive,
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        await vaccineRepository.EnsureCatalogSeededAsync(now, cancellationToken);
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        var items = await vaccineRepository.ListCatalogAsync(includeInactive, cancellationToken);
        var filtered = items.AsEnumerable();

        if (category.HasValue)
        {
            filtered = filtered.Where(v => v.Category == category.Value);
        }

        if (gestationalWeek.HasValue)
        {
            filtered = filtered.Where(v =>
            {
                if (v.Category == VaccineCategory.ContraindicatedInPregnancy)
                {
                    return false;
                }

                var rec = GetActiveRecommendation(v, today);
                if (rec is null)
                {
                    return true;
                }

                if (rec.MinGestationalWeek.HasValue && gestationalWeek.Value < rec.MinGestationalWeek.Value)
                {
                    return false;
                }

                if (rec.MaxGestationalWeek.HasValue && gestationalWeek.Value > rec.MaxGestationalWeek.Value)
                {
                    return false;
                }

                return true;
            });
        }

        return filtered.Select(v => MapCatalogItem(v, today)).ToList();
    }

    public async Task<VaccineCatalogItemDto?> GetCatalogByCodeAsync(
        string code,
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        await vaccineRepository.EnsureCatalogSeededAsync(now, cancellationToken);
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        var item = await vaccineRepository.FindCatalogByCodeAsync(code, cancellationToken);
        return item is null ? null : MapCatalogItem(item, today);
    }

    public async Task<IReadOnlyList<VaccineCatalogItemDto>> ListActiveRecommendationsAsync(
        int? gestationalWeek,
        CancellationToken cancellationToken = default) =>
        await ListCatalogAsync(null, gestationalWeek, includeInactive: false, cancellationToken);

    // --- PORTAL DA PACIENTE ---

    public async Task<PatientVaccineCardResponse> GetPatientCardForPortalAsync(
        string sessionToken,
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        var (session, clinicId) = await RequireValidPortalSessionAsync(sessionToken, now, cancellationToken);
        return await BuildPatientCardAsync(clinicId, session.PatientId, now, cancellationToken);
    }

    public async Task<PatientVaccineDoseDto> RegisterDoseByPatientAsync(
        string sessionToken,
        RegisterPatientVaccineDoseRequest request,
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        var (session, clinicId) = await RequireValidPortalSessionAsync(sessionToken, now, cancellationToken);
        await vaccineRepository.EnsureCatalogSeededAsync(now, cancellationToken);

        var patient = await catalogRepository.FindPatientAsync(session.PatientId, clinicId, cancellationToken)
            ?? throw new KeyNotFoundException("Paciente não encontrada.");

        var catalog = await vaccineRepository.FindCatalogByCodeAsync(request.VaccineCode, cancellationToken)
            ?? throw new KeyNotFoundException($"Vacina '{request.VaccineCode}' não encontrada no catálogo.");

        return await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var record = await vaccineRepository.FindPatientRecordAsync(clinicId, session.PatientId, catalog.Id, ct);
            if (record is null)
            {
                record = PatientVaccineRecord.Create(clinicId, session.PatientId, catalog.Id, now);
                vaccineRepository.AddPatientRecord(record);
            }

            var dose = PatientVaccineDose.CreateByPatient(
                record.Id,
                clinicId,
                session.PatientId,
                request.DoseNumber,
                request.DoseLabel,
                request.ApplicationDate,
                request.GestationalWeekAtApplication,
                request.IsPrePregnancy,
                request.PregnancyReferenceDum,
                request.ApplicationSite,
                request.HealthUnit,
                request.BatchNumber,
                request.Manufacturer,
                request.Notes,
                patient.Name,
                now);

            vaccineRepository.AddDose(dose);

            vaccineRepository.AddAudit(VaccineRecordAudit.Create(
                clinicId,
                session.PatientId,
                record.Id,
                dose.Id,
                "DoseCreatedByPatient",
                "Patient",
                session.PatientId.ToString(),
                patient.Name,
                null,
                null,
                null,
                SerializeDoseSnapshot(dose),
                now));

            auditRepository.Add(AuditEvent.Record(
                clinicId,
                session.PatientId.ToString(),
                patient.Name,
                "PatientVaccineDoseRegistered",
                "patient_vaccine_doses",
                dose.Id.ToString(),
                now,
                JsonSerializer.Serialize(new { catalog.Code, dose.DoseNumber, dose.DoseLabel, Origin = "PatientReported" })));

            return MapDose(dose);
        }, cancellationToken);
    }

    public async Task<PatientVaccineDoseDto> UpdateDoseByPatientAsync(
        string sessionToken,
        Guid doseId,
        UpdatePatientVaccineDoseRequest request,
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        var (session, clinicId) = await RequireValidPortalSessionAsync(sessionToken, now, cancellationToken);

        var patient = await catalogRepository.FindPatientAsync(session.PatientId, clinicId, cancellationToken)
            ?? throw new KeyNotFoundException("Paciente não encontrada.");

        return await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var dose = await vaccineRepository.FindDoseAsync(clinicId, session.PatientId, doseId, ct)
                ?? throw new KeyNotFoundException("Registro de dose não encontrado.");

            var prevSnapshot = SerializeDoseSnapshot(dose);

            dose.UpdateByPatient(
                request.DoseNumber,
                request.DoseLabel,
                request.ApplicationDate,
                request.GestationalWeekAtApplication,
                request.IsPrePregnancy,
                request.ApplicationSite,
                request.HealthUnit,
                request.BatchNumber,
                request.Manufacturer,
                request.Notes,
                now);

            vaccineRepository.AddAudit(VaccineRecordAudit.Create(
                clinicId,
                session.PatientId,
                dose.PatientVaccineRecordId,
                dose.Id,
                "DoseUpdatedByPatient",
                "Patient",
                session.PatientId.ToString(),
                patient.Name,
                null,
                null,
                prevSnapshot,
                SerializeDoseSnapshot(dose),
                now));

            auditRepository.Add(AuditEvent.Record(
                clinicId,
                session.PatientId.ToString(),
                patient.Name,
                "PatientVaccineDoseUpdated",
                "patient_vaccine_doses",
                dose.Id.ToString(),
                now,
                JsonSerializer.Serialize(new { dose.DoseNumber, dose.DoseLabel })));

            return MapDose(dose);
        }, cancellationToken);
    }

    public async Task<VaccineAttachmentDto> UploadAttachmentByPatientAsync(
        string sessionToken,
        Guid doseId,
        Stream fileStream,
        string fileName,
        string contentType,
        long fileSizeBytes,
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        var (session, clinicId) = await RequireValidPortalSessionAsync(sessionToken, now, cancellationToken);

        var patient = await catalogRepository.FindPatientAsync(session.PatientId, clinicId, cancellationToken)
            ?? throw new KeyNotFoundException("Paciente não encontrada.");

        return await SaveAttachmentInternalAsync(
            clinicId,
            session.PatientId,
            doseId,
            fileStream,
            fileName,
            contentType,
            fileSizeBytes,
            "Patient",
            session.PatientId.ToString(),
            patient.Name,
            null,
            now,
            cancellationToken);
    }

    public async Task<VaccineAttachmentDownloadResult> DownloadAttachmentForPatientAsync(
        string sessionToken,
        Guid attachmentId,
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        var (session, clinicId) = await RequireValidPortalSessionAsync(sessionToken, now, cancellationToken);

        var patient = await catalogRepository.FindPatientAsync(session.PatientId, clinicId, cancellationToken)
            ?? throw new KeyNotFoundException("Paciente não encontrada.");

        return await DownloadAttachmentInternalAsync(
            clinicId,
            session.PatientId,
            attachmentId,
            session.PatientId.ToString(),
            patient.Name,
            now,
            cancellationToken);
    }

    // --- VISÃO MÉDICA / CLÍNICA ---

    public async Task<PatientVaccineCardResponse> GetPatientCardForDoctorAsync(
        Guid patientId,
        CancellationToken cancellationToken = default)
    {
        var actor = RequireActor(Permissions.RecordsRead);
        var now = timeProvider.GetUtcNow();
        return await BuildPatientCardAsync(actor.ClinicId, patientId, now, cancellationToken);
    }

    public async Task<IReadOnlyList<PatientVaccineCardItemDto>> GetCardItemsForPdfAsync(
        Guid clinicId,
        Guid patientId,
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        var card = await BuildPatientCardAsync(clinicId, patientId, now, cancellationToken);
        return card.Items;
    }

    public async Task<PatientVaccineDoseDto> RegisterDoseByProfessionalAsync(
        Guid patientId,
        RegisterProfessionalVaccineDoseRequest request,
        CancellationToken cancellationToken = default)
    {
        var actor = RequireActor(Permissions.RecordsUpdate);
        var professionalId = ResolveProfessionalId(actor);
        var now = timeProvider.GetUtcNow();

        await vaccineRepository.EnsureCatalogSeededAsync(now, cancellationToken);

        var patient = await catalogRepository.FindPatientAsync(patientId, actor.ClinicId, cancellationToken)
            ?? throw new KeyNotFoundException("Paciente não encontrada na clínica.");

        var catalog = await vaccineRepository.FindCatalogByCodeAsync(request.VaccineCode, cancellationToken)
            ?? throw new KeyNotFoundException($"Vacina '{request.VaccineCode}' não encontrada no catálogo.");

        return await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var record = await vaccineRepository.FindPatientRecordAsync(actor.ClinicId, patientId, catalog.Id, ct);
            if (record is null)
            {
                record = PatientVaccineRecord.Create(actor.ClinicId, patientId, catalog.Id, now);
                vaccineRepository.AddPatientRecord(record);
            }
            else if (record.MarkedNotApplicable)
            {
                record.ClearNotApplicable(now);
            }

            var dose = PatientVaccineDose.CreateByProfessional(
                record.Id,
                actor.ClinicId,
                patientId,
                request.MedicalRecordId,
                request.DoseNumber,
                request.DoseLabel,
                request.ApplicationDate,
                request.GestationalWeekAtApplication,
                request.IsPrePregnancy,
                request.PregnancyReferenceDum,
                request.ApplicationSite,
                request.HealthUnit,
                request.BatchNumber,
                request.Manufacturer,
                request.Notes,
                professionalId,
                actor.Name,
                now);

            vaccineRepository.AddDose(dose);

            vaccineRepository.AddAudit(VaccineRecordAudit.Create(
                actor.ClinicId,
                patientId,
                record.Id,
                dose.Id,
                "DoseCreatedByProfessional",
                "Professional",
                actor.UserId.ToString(),
                actor.Name,
                actor.Role,
                null,
                null,
                SerializeDoseSnapshot(dose),
                now));

            auditRepository.Add(AuditEvent.Record(
                actor.ClinicId,
                actor.UserId.ToString(),
                actor.Name,
                "ProfessionalVaccineDoseRegistered",
                "patient_vaccine_doses",
                dose.Id.ToString(),
                now,
                JsonSerializer.Serialize(new { patientId, patient.Name, catalog.Code, dose.DoseNumber, dose.DoseLabel })));

            return MapDose(dose);
        }, cancellationToken);
    }

    public async Task<PatientVaccineDoseDto> UpdateDoseByProfessionalAsync(
        Guid patientId,
        Guid doseId,
        UpdateProfessionalVaccineDoseRequest request,
        CancellationToken cancellationToken = default)
    {
        var actor = RequireActor(Permissions.RecordsUpdate);
        var professionalId = ResolveProfessionalId(actor);
        var now = timeProvider.GetUtcNow();

        if (string.IsNullOrWhiteSpace(request.Justification))
        {
            throw new ArgumentException("A justificativa clínica é obrigatória para alterar um registro vacinal.", nameof(request));
        }

        return await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var dose = await vaccineRepository.FindDoseAsync(actor.ClinicId, patientId, doseId, ct)
                ?? throw new KeyNotFoundException("Registro de dose não encontrado.");

            var prevSnapshot = SerializeDoseSnapshot(dose);

            dose.UpdateByProfessional(
                request.DoseNumber,
                request.DoseLabel,
                request.ApplicationDate,
                request.GestationalWeekAtApplication,
                request.IsPrePregnancy,
                request.ApplicationSite,
                request.HealthUnit,
                request.BatchNumber,
                request.Manufacturer,
                request.Notes,
                professionalId,
                actor.Name,
                request.ValidateAfterUpdate,
                request.ValidationNotes,
                now);

            vaccineRepository.AddAudit(VaccineRecordAudit.Create(
                actor.ClinicId,
                patientId,
                dose.PatientVaccineRecordId,
                dose.Id,
                "DoseUpdatedByProfessional",
                "Professional",
                actor.UserId.ToString(),
                actor.Name,
                actor.Role,
                request.Justification,
                prevSnapshot,
                SerializeDoseSnapshot(dose),
                now));

            auditRepository.Add(AuditEvent.Record(
                actor.ClinicId,
                actor.UserId.ToString(),
                actor.Name,
                "ProfessionalVaccineDoseUpdated",
                "patient_vaccine_doses",
                dose.Id.ToString(),
                now,
                JsonSerializer.Serialize(new { patientId, request.Justification, request.ValidateAfterUpdate })));

            return MapDose(dose);
        }, cancellationToken);
    }

    public async Task<PatientVaccineDoseDto> ValidateDoseAsync(
        Guid patientId,
        Guid doseId,
        ValidateVaccineDoseRequest request,
        CancellationToken cancellationToken = default)
    {
        var actor = RequireActor(Permissions.RecordsUpdate);
        var professionalId = ResolveProfessionalId(actor);
        var now = timeProvider.GetUtcNow();

        return await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var dose = await vaccineRepository.FindDoseAsync(actor.ClinicId, patientId, doseId, ct)
                ?? throw new KeyNotFoundException("Registro de dose não encontrado.");

            var prevSnapshot = SerializeDoseSnapshot(dose);
            dose.Validate(professionalId, actor.Name, request.ValidationNotes, now);

            vaccineRepository.AddAudit(VaccineRecordAudit.Create(
                actor.ClinicId,
                patientId,
                dose.PatientVaccineRecordId,
                dose.Id,
                "DoseValidated",
                "Professional",
                actor.UserId.ToString(),
                actor.Name,
                actor.Role,
                request.ValidationNotes,
                prevSnapshot,
                SerializeDoseSnapshot(dose),
                now));

            auditRepository.Add(AuditEvent.Record(
                actor.ClinicId,
                actor.UserId.ToString(),
                actor.Name,
                "VaccineDoseValidated",
                "patient_vaccine_doses",
                dose.Id.ToString(),
                now,
                JsonSerializer.Serialize(new { patientId, dose.DoseNumber, dose.DoseLabel })));

            return MapDose(dose);
        }, cancellationToken);
    }

    public async Task<PatientVaccineDoseDto> RequestCorrectionAsync(
        Guid patientId,
        Guid doseId,
        RequestVaccineCorrectionRequest request,
        CancellationToken cancellationToken = default)
    {
        var actor = RequireActor(Permissions.RecordsUpdate);
        var professionalId = ResolveProfessionalId(actor);
        var now = timeProvider.GetUtcNow();

        return await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var dose = await vaccineRepository.FindDoseAsync(actor.ClinicId, patientId, doseId, ct)
                ?? throw new KeyNotFoundException("Registro de dose não encontrado.");

            var prevSnapshot = SerializeDoseSnapshot(dose);
            dose.RequestCorrection(professionalId, actor.Name, request.Reason, now);

            vaccineRepository.AddAudit(VaccineRecordAudit.Create(
                actor.ClinicId,
                patientId,
                dose.PatientVaccineRecordId,
                dose.Id,
                "CorrectionRequested",
                "Professional",
                actor.UserId.ToString(),
                actor.Name,
                actor.Role,
                request.Reason,
                prevSnapshot,
                SerializeDoseSnapshot(dose),
                now));

            auditRepository.Add(AuditEvent.Record(
                actor.ClinicId,
                actor.UserId.ToString(),
                actor.Name,
                "VaccineDoseCorrectionRequested",
                "patient_vaccine_doses",
                dose.Id.ToString(),
                now,
                JsonSerializer.Serialize(new { patientId, request.Reason })));

            return MapDose(dose);
        }, cancellationToken);
    }

    public async Task<PatientVaccineCardItemDto> MarkNotApplicableAsync(
        Guid patientId,
        string vaccineCode,
        MarkVaccineNotApplicableRequest request,
        CancellationToken cancellationToken = default)
    {
        var actor = RequireActor(Permissions.RecordsUpdate);
        var professionalId = ResolveProfessionalId(actor);
        var now = timeProvider.GetUtcNow();
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        await vaccineRepository.EnsureCatalogSeededAsync(now, cancellationToken);

        _ = await catalogRepository.FindPatientAsync(patientId, actor.ClinicId, cancellationToken)
            ?? throw new KeyNotFoundException("Paciente não encontrada na clínica.");

        var catalog = await vaccineRepository.FindCatalogByCodeAsync(vaccineCode, cancellationToken)
            ?? throw new KeyNotFoundException($"Vacina '{vaccineCode}' não encontrada no catálogo.");

        await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var record = await vaccineRepository.FindPatientRecordAsync(actor.ClinicId, patientId, catalog.Id, ct);
            if (record is null)
            {
                record = PatientVaccineRecord.Create(actor.ClinicId, patientId, catalog.Id, now);
                vaccineRepository.AddPatientRecord(record);
            }

            record.MarkNotApplicable(professionalId, actor.Name, request.Justification, now);

            vaccineRepository.AddAudit(VaccineRecordAudit.Create(
                actor.ClinicId,
                patientId,
                record.Id,
                null,
                "MarkedNotApplicable",
                "Professional",
                actor.UserId.ToString(),
                actor.Name,
                actor.Role,
                request.Justification,
                null,
                JsonSerializer.Serialize(new { MarkedNotApplicable = true, request.Justification }),
                now));

            auditRepository.Add(AuditEvent.Record(
                actor.ClinicId,
                actor.UserId.ToString(),
                actor.Name,
                "VaccineMarkedNotApplicable",
                "patient_vaccine_records",
                record.Id.ToString(),
                now,
                JsonSerializer.Serialize(new { patientId, catalog.Code, request.Justification })));

            return true;
        }, cancellationToken);

        var updatedRecord = await vaccineRepository.FindPatientRecordAsync(actor.ClinicId, patientId, catalog.Id, cancellationToken);
        return MapCardItem(catalog, updatedRecord, today);
    }

    public async Task<VaccineAttachmentDto> UploadAttachmentByProfessionalAsync(
        Guid patientId,
        Guid doseId,
        Stream fileStream,
        string fileName,
        string contentType,
        long fileSizeBytes,
        CancellationToken cancellationToken = default)
    {
        var actor = RequireActor(Permissions.RecordsUpdate);
        var now = timeProvider.GetUtcNow();

        _ = await catalogRepository.FindPatientAsync(patientId, actor.ClinicId, cancellationToken)
            ?? throw new KeyNotFoundException("Paciente não encontrada na clínica.");

        return await SaveAttachmentInternalAsync(
            actor.ClinicId,
            patientId,
            doseId,
            fileStream,
            fileName,
            contentType,
            fileSizeBytes,
            "Professional",
            actor.UserId.ToString(),
            actor.Name,
            actor.Role,
            now,
            cancellationToken);
    }

    public async Task<VaccineAttachmentDownloadResult> DownloadAttachmentForDoctorAsync(
        Guid patientId,
        Guid attachmentId,
        CancellationToken cancellationToken = default)
    {
        var actor = RequireActor(Permissions.RecordsRead);
        var now = timeProvider.GetUtcNow();

        return await DownloadAttachmentInternalAsync(
            actor.ClinicId,
            patientId,
            attachmentId,
            actor.UserId.ToString(),
            actor.Name,
            now,
            cancellationToken);
    }

    public async Task<IReadOnlyList<VaccineAuditEntryDto>> ListAuditHistoryAsync(
        Guid patientId,
        CancellationToken cancellationToken = default)
    {
        var actor = RequireActor(Permissions.RecordsRead);
        var now = timeProvider.GetUtcNow();
        await vaccineRepository.EnsureCatalogSeededAsync(now, cancellationToken);

        var records = await vaccineRepository.ListPatientRecordsAsync(actor.ClinicId, patientId, cancellationToken);
        var recordToCatalog = records.ToDictionary(r => r.Id, r => r.VaccineCatalog);

        var audits = await vaccineRepository.ListAuditHistoryAsync(actor.ClinicId, patientId, cancellationToken);

        return audits.Select(a =>
        {
            recordToCatalog.TryGetValue(a.PatientVaccineRecordId, out var cat);
            return new VaccineAuditEntryDto(
                a.Id,
                a.PatientVaccineRecordId,
                a.PatientVaccineDoseId,
                cat?.Code ?? string.Empty,
                cat?.DisplayName ?? "Vacina",
                a.Action,
                a.ActorType,
                a.ActorId,
                a.ActorName,
                a.ProfessionalRegistration,
                a.Justification,
                a.OccurredAt);
        }).ToList();
    }

    // --- HELPERS INTERNOS ---

    private async Task<PatientVaccineCardResponse> BuildPatientCardAsync(
        Guid clinicId,
        Guid patientId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        await vaccineRepository.EnsureCatalogSeededAsync(now, cancellationToken);
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        var patient = await catalogRepository.FindPatientAsync(patientId, clinicId, cancellationToken)
            ?? throw new KeyNotFoundException("Paciente não encontrada.");

        var catalog = await vaccineRepository.ListCatalogAsync(includeInactive: false, cancellationToken);
        var records = await vaccineRepository.ListPatientRecordsAsync(clinicId, patientId, cancellationToken);
        var visits = await medicalRecordRepository.ListPrenatalVisitsByPatientAsync(patientId, clinicId, cancellationToken);

        var latestVisit = visits.OrderByDescending(v => v.VisitDate).FirstOrDefault();
        int? currentGestationalWeek = latestVisit?.GestationalAgeWeeks;
        DateOnly? referenceDum = null;
        if (latestVisit is not null)
        {
            var totalDays = latestVisit.GestationalAgeWeeks * 7 + latestVisit.GestationalAgeDays;
            referenceDum = latestVisit.VisitDate.AddDays(-totalDays);
        }

        var recordMap = records.ToDictionary(r => r.VaccineCatalogId);
        var items = catalog.Select(c =>
        {
            recordMap.TryGetValue(c.Id, out var record);
            return MapCardItem(c, record, today);
        }).ToList();

        var allDoses = items.SelectMany(i => i.Doses).ToList();

        return new PatientVaccineCardResponse(
            patient.Id,
            patient.Name,
            currentGestationalWeek,
            referenceDum,
            allDoses.Count,
            allDoses.Count(d => d.ValidationStatus == VaccineValidationStatus.PendingReview),
            allDoses.Count(d => d.ValidationStatus == VaccineValidationStatus.Validated),
            allDoses.Count(d => d.ValidationStatus == VaccineValidationStatus.CorrectionRequired),
            items);
    }

    private async Task<VaccineAttachmentDto> SaveAttachmentInternalAsync(
        Guid clinicId,
        Guid patientId,
        Guid doseId,
        Stream fileStream,
        string fileName,
        string contentType,
        long fileSizeBytes,
        string actorType,
        string actorId,
        string actorName,
        string? professionalRegistration,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (fileSizeBytes <= 0 || fileSizeBytes > MaxAttachmentBytes)
        {
            throw new ArgumentException("O comprovante deve ter entre 1 byte e 15 MB.");
        }

        var normalizedContentType = (contentType ?? string.Empty).Trim().ToLowerInvariant();
        if (!AllowedContentTypes.Contains(normalizedContentType))
        {
            throw new ArgumentException("Formato de arquivo não permitido. Envie PDF, PNG, JPG ou WEBP.");
        }

        var safeFileName = Path.GetFileName(fileName ?? string.Empty);
        var ext = Path.GetExtension(safeFileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext))
        {
            throw new ArgumentException("Extensão de arquivo não permitida. Use .pdf, .png, .jpg, .jpeg ou .webp.");
        }

        using var ms = new MemoryStream();
        await fileStream.CopyToAsync(ms, cancellationToken);
        var bytes = ms.ToArray();
        if (bytes.Length == 0 || bytes.Length > MaxAttachmentBytes)
        {
            throw new ArgumentException("O tamanho do arquivo excede o limite permitido (15 MB).");
        }

        var fileHash = Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();

        return await unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var dose = await vaccineRepository.FindDoseAsync(clinicId, patientId, doseId, ct)
                ?? throw new KeyNotFoundException("Dose vacinal não encontrada.");

            if (actorType == "Patient" && dose.Origin != VaccineRecordOrigin.PatientReported)
            {
                throw new InvalidOperationException("A paciente só pode anexar comprovantes em registros informados por ela.");
            }

            var attachmentId = Guid.NewGuid();
            var storagePath = $"patients/{patientId}/vaccines/{attachmentId}{ext.ToLowerInvariant()}";

            using (var uploadStream = new MemoryStream(bytes))
            {
                await fileStorage.SaveFileAsync(storagePath, uploadStream, ct);
            }

            var attachment = VaccineRecordAttachment.Create(
                clinicId,
                patientId,
                dose.Id,
                safeFileName,
                normalizedContentType,
                bytes.Length,
                fileHash,
                storagePath,
                actorType,
                actorId,
                actorName,
                now);

            vaccineRepository.AddAttachment(attachment);

            vaccineRepository.AddAudit(VaccineRecordAudit.Create(
                clinicId,
                patientId,
                dose.PatientVaccineRecordId,
                dose.Id,
                "AttachmentUploaded",
                actorType,
                actorId,
                actorName,
                professionalRegistration,
                null,
                null,
                JsonSerializer.Serialize(new { attachment.Id, attachment.FileName, attachment.ContentType, attachment.FileSizeBytes }),
                now));

            auditRepository.Add(AuditEvent.Record(
                clinicId,
                actorId,
                actorName,
                "VaccineAttachmentUploaded",
                "vaccine_record_attachments",
                attachment.Id.ToString(),
                now,
                JsonSerializer.Serialize(new { patientId, doseId, attachment.FileName, attachment.FileHash })));

            return new VaccineAttachmentDto(
                attachment.Id,
                attachment.FileName,
                attachment.ContentType,
                attachment.FileSizeBytes,
                attachment.UploadedByActorType,
                attachment.UploadedByActorName,
                attachment.CreatedAt);
        }, cancellationToken);
    }

    private async Task<VaccineAttachmentDownloadResult> DownloadAttachmentInternalAsync(
        Guid clinicId,
        Guid patientId,
        Guid attachmentId,
        string actorId,
        string actorName,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var attachment = await vaccineRepository.FindAttachmentAsync(clinicId, patientId, attachmentId, cancellationToken)
            ?? throw new KeyNotFoundException("Comprovante não encontrado.");

        await using var stream = await fileStorage.GetFileAsync(attachment.StoragePath, cancellationToken)
            ?? throw new FileNotFoundException("Arquivo do comprovante não encontrado no armazenamento.");

        using var ms = new MemoryStream();
        await stream.CopyToAsync(ms, cancellationToken);

        await unitOfWork.ExecuteInTransactionAsync(_ =>
        {
            auditRepository.Add(AuditEvent.Record(
                clinicId,
                actorId,
                actorName,
                "VaccineAttachmentDownloaded",
                "vaccine_record_attachments",
                attachment.Id.ToString(),
                now,
                JsonSerializer.Serialize(new { patientId, attachment.FileName })));
            return Task.FromResult(true);
        }, cancellationToken);

        return new VaccineAttachmentDownloadResult(ms.ToArray(), attachment.ContentType, attachment.FileName);
    }

    private async Task<(Domain.Portal.PatientPortalSession Session, Guid ClinicId)> RequireValidPortalSessionAsync(
        string sessionToken,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(sessionToken))
        {
            throw new UnauthorizedAccessException("Token de sessão da paciente ausente.");
        }

        var session = await portalRepository.GetSessionAsync(sessionToken, now, cancellationToken)
            ?? throw new UnauthorizedAccessException("Sessão inválida ou expirada.");

        var clinicId = await portalRepository.ResolveClinicIdAsync(null, cancellationToken)
            ?? throw new InvalidOperationException("Nenhuma clínica disponível.");

        return (session, clinicId);
    }

    private CurrentActor RequireActor(string permission)
    {
        var actor = actorAccessor.RequireActor();
        actor.EnsurePermission(permission);
        return actor;
    }

    private static Guid ResolveProfessionalId(CurrentActor actor)
    {
        if (actor.ProfessionalId.HasValue && actor.ProfessionalId.Value != Guid.Empty)
        {
            return actor.ProfessionalId.Value;
        }

        if (Guid.TryParse(actor.UserId, out var parsed) && parsed != Guid.Empty)
        {
            return parsed;
        }

        var hash = SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(actor.UserId));
        return new Guid(hash.AsSpan(0, 16));
    }

    private static VaccineRecommendation? GetActiveRecommendation(VaccineCatalog catalog, DateOnly today) =>
        catalog.Recommendations
            .Where(r => r.IsEffectiveOn(today))
            .OrderByDescending(r => r.EffectiveFrom)
            .FirstOrDefault();

    private static VaccineCatalogItemDto MapCatalogItem(VaccineCatalog catalog, DateOnly today)
    {
        var activeRec = GetActiveRecommendation(catalog, today);
        return new VaccineCatalogItemDto(
            catalog.Id,
            catalog.Code,
            catalog.OfficialName,
            catalog.DisplayName,
            catalog.Acronym,
            catalog.Description,
            catalog.PreventedDiseases,
            catalog.Category,
            catalog.PregnancyClassification,
            catalog.IsActive,
            catalog.DisplayOrder,
            activeRec is null
                ? null
                : new VaccineRecommendationDto(
                    activeRec.Id,
                    activeRec.CalendarVersion,
                    activeRec.Source,
                    activeRec.RecommendedScheme,
                    activeRec.RecommendedDosesCount,
                    activeRec.MinGestationalWeek,
                    activeRec.MaxGestationalWeek,
                    activeRec.IntervalDays,
                    activeRec.RecurrenceRule,
                    activeRec.ClinicalGuidance,
                    activeRec.EffectiveFrom,
                    activeRec.EffectiveTo,
                    activeRec.IsActive));
    }

    private static PatientVaccineCardItemDto MapCardItem(
        VaccineCatalog catalog,
        PatientVaccineRecord? record,
        DateOnly today)
    {
        var doses = record?.Doses
            .OrderBy(d => d.ApplicationDate ?? DateOnly.MinValue)
            .ThenBy(d => d.DoseNumber)
            .ThenBy(d => d.CreatedAt)
            .Select(MapDose)
            .ToList() ?? [];

        var statusSummary = ComputeStatusSummary(record, doses);

        return new PatientVaccineCardItemDto(
            MapCatalogItem(catalog, today),
            record?.Id,
            record?.MarkedNotApplicable ?? false,
            record?.NotApplicableJustification,
            record?.NotApplicableByProfessionalName,
            record?.NotApplicableAt,
            statusSummary,
            doses);
    }

    private static string ComputeStatusSummary(PatientVaccineRecord? record, IReadOnlyList<PatientVaccineDoseDto> doses)
    {
        if (record?.MarkedNotApplicable == true)
        {
            return "nao_aplicavel";
        }

        if (doses.Count == 0)
        {
            return "nao_informado";
        }

        if (doses.Any(d => d.ValidationStatus == VaccineValidationStatus.CorrectionRequired))
        {
            return "requer_correcao";
        }

        if (doses.Any(d => d.ValidationStatus == VaccineValidationStatus.PendingReview))
        {
            return "pendente_avaliacao";
        }

        if (doses.All(d => d.ValidationStatus == VaccineValidationStatus.Validated))
        {
            return "validado";
        }

        return "registrado_paciente";
    }

    private static PatientVaccineDoseDto MapDose(PatientVaccineDose dose) =>
        new(
            dose.Id,
            dose.PatientVaccineRecordId,
            dose.MedicalRecordId,
            dose.DoseNumber,
            dose.DoseLabel,
            dose.ApplicationDate,
            dose.GestationalWeekAtApplication,
            dose.IsPrePregnancy,
            dose.PregnancyReferenceDum,
            dose.ApplicationSite,
            dose.HealthUnit,
            dose.BatchNumber,
            dose.Manufacturer,
            dose.Notes,
            dose.Origin,
            dose.ValidationStatus,
            dose.ValidatedByProfessionalId,
            dose.ValidatedByProfessionalName,
            dose.ValidatedAt,
            dose.ValidationNotes,
            dose.CorrectionReason,
            dose.CreatedByActorName,
            dose.CreatedAt,
            dose.UpdatedAt,
            dose.Attachments
                .Where(a => a.IsActive)
                .OrderByDescending(a => a.CreatedAt)
                .Select(a => new VaccineAttachmentDto(
                    a.Id,
                    a.FileName,
                    a.ContentType,
                    a.FileSizeBytes,
                    a.UploadedByActorType,
                    a.UploadedByActorName,
                    a.CreatedAt))
                .ToList());

    private static string SerializeDoseSnapshot(PatientVaccineDose dose) =>
        JsonSerializer.Serialize(new
        {
            dose.DoseNumber,
            dose.DoseLabel,
            dose.ApplicationDate,
            dose.GestationalWeekAtApplication,
            dose.IsPrePregnancy,
            dose.ApplicationSite,
            dose.HealthUnit,
            dose.BatchNumber,
            dose.Manufacturer,
            dose.Notes,
            Origin = dose.Origin.ToString(),
            ValidationStatus = dose.ValidationStatus.ToString(),
            dose.ValidatedByProfessionalName,
            dose.ValidatedAt,
            dose.ValidationNotes,
            dose.CorrectionReason
        });
}
