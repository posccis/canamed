using Canamed.Domain.Common;

namespace Canamed.Domain.MedicalRecords;

/// <summary>
/// Dose individual registrada no histórico vacinal da paciente (SPEC-0040).
/// Suporta múltiplas doses, reforços, gestações distintas, origem e fluxo de validação clínica.
/// </summary>
public sealed class PatientVaccineDose : Entity
{
    private readonly List<VaccineRecordAttachment> _attachments = [];

    private PatientVaccineDose()
    {
    }

    public Guid PatientVaccineRecordId { get; private set; }
    public Guid ClinicId { get; private set; }
    public Guid PatientId { get; private set; }
    public Guid? MedicalRecordId { get; private set; }

    public int DoseNumber { get; private set; }
    public string DoseLabel { get; private set; } = null!;
    public DateOnly? ApplicationDate { get; private set; }
    public int? GestationalWeekAtApplication { get; private set; }
    public bool IsPrePregnancy { get; private set; }
    public DateOnly? PregnancyReferenceDum { get; private set; }

    public string? ApplicationSite { get; private set; }
    public string? HealthUnit { get; private set; }
    public string? BatchNumber { get; private set; }
    public string? Manufacturer { get; private set; }
    public string? Notes { get; private set; }

    public VaccineRecordOrigin Origin { get; private set; }
    public VaccineValidationStatus ValidationStatus { get; private set; }

    public Guid? ValidatedByProfessionalId { get; private set; }
    public string? ValidatedByProfessionalName { get; private set; }
    public DateTimeOffset? ValidatedAt { get; private set; }
    public string? ValidationNotes { get; private set; }
    public string? CorrectionReason { get; private set; }

    public string CreatedByActorId { get; private set; } = null!;
    public string CreatedByActorName { get; private set; } = null!;

    public PatientVaccineRecord PatientVaccineRecord { get; private set; } = null!;
    public IReadOnlyList<VaccineRecordAttachment> Attachments => _attachments;

    public static PatientVaccineDose CreateByPatient(
        Guid patientVaccineRecordId,
        Guid clinicId,
        Guid patientId,
        int doseNumber,
        string doseLabel,
        DateOnly? applicationDate,
        int? gestationalWeekAtApplication,
        bool isPrePregnancy,
        DateOnly? pregnancyReferenceDum,
        string? applicationSite,
        string? healthUnit,
        string? batchNumber,
        string? manufacturer,
        string? notes,
        string patientName,
        DateTimeOffset now)
    {
        ValidateCommon(patientVaccineRecordId, clinicId, patientId, doseNumber, doseLabel, gestationalWeekAtApplication, isPrePregnancy);

        var dose = new PatientVaccineDose
        {
            PatientVaccineRecordId = patientVaccineRecordId,
            ClinicId = clinicId,
            PatientId = patientId,
            MedicalRecordId = null,
            DoseNumber = doseNumber,
            DoseLabel = doseLabel.Trim(),
            ApplicationDate = applicationDate,
            GestationalWeekAtApplication = isPrePregnancy ? null : gestationalWeekAtApplication,
            IsPrePregnancy = isPrePregnancy,
            PregnancyReferenceDum = isPrePregnancy ? null : pregnancyReferenceDum,
            ApplicationSite = NormalizeOptional(applicationSite),
            HealthUnit = NormalizeOptional(healthUnit),
            BatchNumber = NormalizeOptional(batchNumber),
            Manufacturer = NormalizeOptional(manufacturer),
            Notes = NormalizeOptional(notes),
            Origin = VaccineRecordOrigin.PatientReported,
            ValidationStatus = VaccineValidationStatus.PendingReview,
            CreatedByActorId = patientId.ToString(),
            CreatedByActorName = string.IsNullOrWhiteSpace(patientName) ? "Paciente" : patientName.Trim()
        };

        dose.MarkCreated(now);
        return dose;
    }

    public static PatientVaccineDose CreateByProfessional(
        Guid patientVaccineRecordId,
        Guid clinicId,
        Guid patientId,
        Guid? medicalRecordId,
        int doseNumber,
        string doseLabel,
        DateOnly? applicationDate,
        int? gestationalWeekAtApplication,
        bool isPrePregnancy,
        DateOnly? pregnancyReferenceDum,
        string? applicationSite,
        string? healthUnit,
        string? batchNumber,
        string? manufacturer,
        string? notes,
        Guid professionalId,
        string professionalName,
        DateTimeOffset now)
    {
        ValidateCommon(patientVaccineRecordId, clinicId, patientId, doseNumber, doseLabel, gestationalWeekAtApplication, isPrePregnancy);

        if (professionalId == Guid.Empty)
        {
            throw new ArgumentException("O profissional responsável é obrigatório.", nameof(professionalId));
        }

        var profName = string.IsNullOrWhiteSpace(professionalName) ? "Profissional" : professionalName.Trim();

        var dose = new PatientVaccineDose
        {
            PatientVaccineRecordId = patientVaccineRecordId,
            ClinicId = clinicId,
            PatientId = patientId,
            MedicalRecordId = medicalRecordId,
            DoseNumber = doseNumber,
            DoseLabel = doseLabel.Trim(),
            ApplicationDate = applicationDate,
            GestationalWeekAtApplication = isPrePregnancy ? null : gestationalWeekAtApplication,
            IsPrePregnancy = isPrePregnancy,
            PregnancyReferenceDum = isPrePregnancy ? null : pregnancyReferenceDum,
            ApplicationSite = NormalizeOptional(applicationSite),
            HealthUnit = NormalizeOptional(healthUnit),
            BatchNumber = NormalizeOptional(batchNumber),
            Manufacturer = NormalizeOptional(manufacturer),
            Notes = NormalizeOptional(notes),
            Origin = VaccineRecordOrigin.ProfessionalRecorded,
            ValidationStatus = VaccineValidationStatus.Validated,
            ValidatedByProfessionalId = professionalId,
            ValidatedByProfessionalName = profName,
            ValidatedAt = now,
            ValidationNotes = NormalizeOptional(notes),
            CreatedByActorId = professionalId.ToString(),
            CreatedByActorName = profName
        };

        dose.MarkCreated(now);
        return dose;
    }

    public void UpdateByPatient(
        int doseNumber,
        string doseLabel,
        DateOnly? applicationDate,
        int? gestationalWeekAtApplication,
        bool isPrePregnancy,
        string? applicationSite,
        string? healthUnit,
        string? batchNumber,
        string? manufacturer,
        string? notes,
        DateTimeOffset now)
    {
        if (Origin != VaccineRecordOrigin.PatientReported)
        {
            throw new InvalidOperationException("Registros lançados por um profissional de saúde não podem ser alterados pela paciente.");
        }

        if (ValidationStatus is VaccineValidationStatus.Validated or VaccineValidationStatus.NotApplicable)
        {
            throw new InvalidOperationException("Registros já validados ou marcados como não aplicáveis não podem ser editados pela paciente.");
        }

        ValidateCommon(PatientVaccineRecordId, ClinicId, PatientId, doseNumber, doseLabel, gestationalWeekAtApplication, isPrePregnancy);

        DoseNumber = doseNumber;
        DoseLabel = doseLabel.Trim();
        ApplicationDate = applicationDate;
        IsPrePregnancy = isPrePregnancy;
        GestationalWeekAtApplication = isPrePregnancy ? null : gestationalWeekAtApplication;
        ApplicationSite = NormalizeOptional(applicationSite);
        HealthUnit = NormalizeOptional(healthUnit);
        BatchNumber = NormalizeOptional(batchNumber);
        Manufacturer = NormalizeOptional(manufacturer);
        Notes = NormalizeOptional(notes);
        ValidationStatus = VaccineValidationStatus.PendingReview;
        CorrectionReason = null;
        MarkUpdated(now);
    }

    public void UpdateByProfessional(
        int doseNumber,
        string doseLabel,
        DateOnly? applicationDate,
        int? gestationalWeekAtApplication,
        bool isPrePregnancy,
        string? applicationSite,
        string? healthUnit,
        string? batchNumber,
        string? manufacturer,
        string? notes,
        Guid professionalId,
        string professionalName,
        bool validateAfterUpdate,
        string? validationNotes,
        DateTimeOffset now)
    {
        ValidateCommon(PatientVaccineRecordId, ClinicId, PatientId, doseNumber, doseLabel, gestationalWeekAtApplication, isPrePregnancy);

        if (professionalId == Guid.Empty)
        {
            throw new ArgumentException("O profissional responsável é obrigatório.", nameof(professionalId));
        }

        DoseNumber = doseNumber;
        DoseLabel = doseLabel.Trim();
        ApplicationDate = applicationDate;
        IsPrePregnancy = isPrePregnancy;
        GestationalWeekAtApplication = isPrePregnancy ? null : gestationalWeekAtApplication;
        ApplicationSite = NormalizeOptional(applicationSite);
        HealthUnit = NormalizeOptional(healthUnit);
        BatchNumber = NormalizeOptional(batchNumber);
        Manufacturer = NormalizeOptional(manufacturer);
        Notes = NormalizeOptional(notes);

        if (validateAfterUpdate)
        {
            ValidationStatus = VaccineValidationStatus.Validated;
            ValidatedByProfessionalId = professionalId;
            ValidatedByProfessionalName = professionalName.Trim();
            ValidatedAt = now;
            ValidationNotes = NormalizeOptional(validationNotes);
            CorrectionReason = null;
        }

        MarkUpdated(now);
    }

    public void Validate(
        Guid professionalId,
        string professionalName,
        string? validationNotes,
        DateTimeOffset now)
    {
        if (professionalId == Guid.Empty)
        {
            throw new ArgumentException("O profissional responsável é obrigatório.", nameof(professionalId));
        }

        ValidationStatus = VaccineValidationStatus.Validated;
        ValidatedByProfessionalId = professionalId;
        ValidatedByProfessionalName = string.IsNullOrWhiteSpace(professionalName) ? "Profissional" : professionalName.Trim();
        ValidatedAt = now;
        ValidationNotes = NormalizeOptional(validationNotes);
        CorrectionReason = null;
        MarkUpdated(now);
    }

    public void RequestCorrection(
        Guid professionalId,
        string professionalName,
        string reason,
        DateTimeOffset now)
    {
        if (professionalId == Guid.Empty)
        {
            throw new ArgumentException("O profissional responsável é obrigatório.", nameof(professionalId));
        }

        if (string.IsNullOrWhiteSpace(reason))
        {
            throw new ArgumentException("O motivo da solicitação de correção é obrigatório.", nameof(reason));
        }

        ValidationStatus = VaccineValidationStatus.CorrectionRequired;
        ValidatedByProfessionalId = professionalId;
        ValidatedByProfessionalName = string.IsNullOrWhiteSpace(professionalName) ? "Profissional" : professionalName.Trim();
        ValidatedAt = now;
        CorrectionReason = reason.Trim();
        MarkUpdated(now);
    }

    private static void ValidateCommon(
        Guid patientVaccineRecordId,
        Guid clinicId,
        Guid patientId,
        int doseNumber,
        string doseLabel,
        int? gestationalWeekAtApplication,
        bool isPrePregnancy)
    {
        if (patientVaccineRecordId == Guid.Empty)
        {
            throw new ArgumentException("O registro vacinal é obrigatório.", nameof(patientVaccineRecordId));
        }

        if (clinicId == Guid.Empty)
        {
            throw new ArgumentException("A clínica é obrigatória.", nameof(clinicId));
        }

        if (patientId == Guid.Empty)
        {
            throw new ArgumentException("A paciente é obrigatória.", nameof(patientId));
        }

        if (doseNumber < 1 || doseNumber > 10)
        {
            throw new ArgumentOutOfRangeException(nameof(doseNumber), "O número da dose deve estar entre 1 e 10.");
        }

        if (string.IsNullOrWhiteSpace(doseLabel))
        {
            throw new ArgumentException("A identificação da dose é obrigatória.", nameof(doseLabel));
        }

        if (!isPrePregnancy && gestationalWeekAtApplication is < 0 or > 45)
        {
            throw new ArgumentOutOfRangeException(nameof(gestationalWeekAtApplication), "A semana gestacional deve estar entre 0 e 45.");
        }
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
