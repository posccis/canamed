using Canamed.Domain.Common;

namespace Canamed.Domain.MedicalRecords;

/// <summary>
/// Trilha de auditoria imutável (append-only) de alterações e validações vacinais (SPEC-0040).
/// </summary>
public sealed class VaccineRecordAudit : Entity
{
    private VaccineRecordAudit()
    {
    }

    public Guid ClinicId { get; private set; }
    public Guid PatientId { get; private set; }
    public Guid PatientVaccineRecordId { get; private set; }
    public Guid? PatientVaccineDoseId { get; private set; }

    public string Action { get; private set; } = null!;
    public string ActorType { get; private set; } = null!;
    public string ActorId { get; private set; } = null!;
    public string ActorName { get; private set; } = null!;
    public string? ProfessionalRegistration { get; private set; }
    public string? Justification { get; private set; }
    public string? PreviousStateJson { get; private set; }
    public string? NewStateJson { get; private set; }
    public DateTimeOffset OccurredAt { get; private set; }

    public static VaccineRecordAudit Create(
        Guid clinicId,
        Guid patientId,
        Guid patientVaccineRecordId,
        Guid? patientVaccineDoseId,
        string action,
        string actorType,
        string actorId,
        string actorName,
        string? professionalRegistration,
        string? justification,
        string? previousStateJson,
        string? newStateJson,
        DateTimeOffset occurredAt)
    {
        var audit = new VaccineRecordAudit
        {
            ClinicId = clinicId,
            PatientId = patientId,
            PatientVaccineRecordId = patientVaccineRecordId,
            PatientVaccineDoseId = patientVaccineDoseId,
            Action = action.Trim(),
            ActorType = actorType.Trim(),
            ActorId = actorId.Trim(),
            ActorName = actorName.Trim(),
            ProfessionalRegistration = string.IsNullOrWhiteSpace(professionalRegistration) ? null : professionalRegistration.Trim(),
            Justification = string.IsNullOrWhiteSpace(justification) ? null : justification.Trim(),
            PreviousStateJson = previousStateJson,
            NewStateJson = newStateJson,
            OccurredAt = occurredAt
        };

        audit.MarkCreated(occurredAt);
        return audit;
    }
}
