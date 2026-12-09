namespace Canamed.Domain.MedicalRecords;

/// <summary>
/// Categoria do catálogo de vacinas no contexto da gestação (Calendário Nacional MS 2026).
/// </summary>
public enum VaccineCategory
{
    RoutinePregnant = 1,
    SpecialSituation = 2,
    ContraindicatedInPregnancy = 3
}

/// <summary>
/// Classificação clínica da vacina durante a gestação.
/// </summary>
public enum PregnancyVaccineClassification
{
    Recommended = 1,
    RiskBenefitEvaluation = 2,
    SpecialClinicalIndication = 3,
    Contraindicated = 4
}

/// <summary>
/// Regra de recorrência da recomendação vacinal.
/// </summary>
public enum VaccineRecurrenceRule
{
    OncePerLifetimeOrHistory = 1,
    PerPregnancy = 2,
    PerSeason = 3,
    RiskEvaluation = 4,
    Contraindicated = 5
}

/// <summary>
/// Origem do registro da dose vacinal.
/// </summary>
public enum VaccineRecordOrigin
{
    PatientReported = 1,
    ProfessionalRecorded = 2
}

/// <summary>
/// Situação de validação clínica de uma dose ou registro vacinal.
/// </summary>
public enum VaccineValidationStatus
{
    PendingReview = 1,
    Validated = 2,
    CorrectionRequired = 3,
    NotApplicable = 4
}
