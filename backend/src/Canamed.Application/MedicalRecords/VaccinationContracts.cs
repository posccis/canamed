using Canamed.Domain.MedicalRecords;

namespace Canamed.Application.MedicalRecords;

public sealed record VaccineRecommendationDto(
    Guid Id,
    string CalendarVersion,
    string Source,
    string RecommendedScheme,
    int? RecommendedDosesCount,
    int? MinGestationalWeek,
    int? MaxGestationalWeek,
    int? IntervalDays,
    VaccineRecurrenceRule RecurrenceRule,
    string? ClinicalGuidance,
    DateOnly EffectiveFrom,
    DateOnly? EffectiveTo,
    bool IsActive);

public sealed record VaccineCatalogItemDto(
    Guid Id,
    string Code,
    string OfficialName,
    string DisplayName,
    string Acronym,
    string Description,
    string PreventedDiseases,
    VaccineCategory Category,
    PregnancyVaccineClassification PregnancyClassification,
    bool IsActive,
    int DisplayOrder,
    VaccineRecommendationDto? ActiveRecommendation);

public sealed record VaccineAttachmentDto(
    Guid Id,
    string FileName,
    string ContentType,
    long FileSizeBytes,
    string UploadedByActorType,
    string UploadedByActorName,
    DateTimeOffset CreatedAt);

public sealed record PatientVaccineDoseDto(
    Guid Id,
    Guid PatientVaccineRecordId,
    Guid? MedicalRecordId,
    int DoseNumber,
    string DoseLabel,
    DateOnly? ApplicationDate,
    int? GestationalWeekAtApplication,
    bool IsPrePregnancy,
    DateOnly? PregnancyReferenceDum,
    string? ApplicationSite,
    string? HealthUnit,
    string? BatchNumber,
    string? Manufacturer,
    string? Notes,
    VaccineRecordOrigin Origin,
    VaccineValidationStatus ValidationStatus,
    Guid? ValidatedByProfessionalId,
    string? ValidatedByProfessionalName,
    DateTimeOffset? ValidatedAt,
    string? ValidationNotes,
    string? CorrectionReason,
    string CreatedByActorName,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<VaccineAttachmentDto> Attachments);

public sealed record PatientVaccineCardItemDto(
    VaccineCatalogItemDto Vaccine,
    Guid? PatientVaccineRecordId,
    bool MarkedNotApplicable,
    string? NotApplicableJustification,
    string? NotApplicableByProfessionalName,
    DateTimeOffset? NotApplicableAt,
    string StatusSummary,
    IReadOnlyList<PatientVaccineDoseDto> Doses);

public sealed record PatientVaccineCardResponse(
    Guid PatientId,
    string PatientName,
    int? CurrentGestationalWeek,
    DateOnly? ReferenceDum,
    int TotalDosesCount,
    int PendingReviewCount,
    int ValidatedCount,
    int CorrectionRequiredCount,
    IReadOnlyList<PatientVaccineCardItemDto> Items);

public sealed record VaccineAuditEntryDto(
    Guid Id,
    Guid PatientVaccineRecordId,
    Guid? PatientVaccineDoseId,
    string VaccineCode,
    string VaccineDisplayName,
    string Action,
    string ActorType,
    string ActorId,
    string ActorName,
    string? ProfessionalRegistration,
    string? Justification,
    DateTimeOffset OccurredAt);

public sealed record RegisterPatientVaccineDoseRequest(
    string VaccineCode,
    int DoseNumber,
    string DoseLabel,
    DateOnly? ApplicationDate,
    int? GestationalWeekAtApplication,
    bool IsPrePregnancy,
    DateOnly? PregnancyReferenceDum,
    string? ApplicationSite,
    string? HealthUnit,
    string? BatchNumber,
    string? Manufacturer,
    string? Notes);

public sealed record UpdatePatientVaccineDoseRequest(
    int DoseNumber,
    string DoseLabel,
    DateOnly? ApplicationDate,
    int? GestationalWeekAtApplication,
    bool IsPrePregnancy,
    string? ApplicationSite,
    string? HealthUnit,
    string? BatchNumber,
    string? Manufacturer,
    string? Notes);

public sealed record RegisterProfessionalVaccineDoseRequest(
    string VaccineCode,
    Guid? MedicalRecordId,
    int DoseNumber,
    string DoseLabel,
    DateOnly? ApplicationDate,
    int? GestationalWeekAtApplication,
    bool IsPrePregnancy,
    DateOnly? PregnancyReferenceDum,
    string? ApplicationSite,
    string? HealthUnit,
    string? BatchNumber,
    string? Manufacturer,
    string? Notes);

public sealed record UpdateProfessionalVaccineDoseRequest(
    int DoseNumber,
    string DoseLabel,
    DateOnly? ApplicationDate,
    int? GestationalWeekAtApplication,
    bool IsPrePregnancy,
    string? ApplicationSite,
    string? HealthUnit,
    string? BatchNumber,
    string? Manufacturer,
    string? Notes,
    bool ValidateAfterUpdate,
    string? ValidationNotes,
    string Justification);

public sealed record ValidateVaccineDoseRequest(
    string? ValidationNotes);

public sealed record RequestVaccineCorrectionRequest(
    string Reason);

public sealed record MarkVaccineNotApplicableRequest(
    string Justification);

public sealed record VaccineAttachmentDownloadResult(
    byte[] Content,
    string ContentType,
    string FileName);
