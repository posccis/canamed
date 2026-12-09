using Canamed.Domain.Common;

namespace Canamed.Domain.MedicalRecords;

/// <summary>
/// Registro longitudinal de uma vacina para a paciente dentro de uma clínica (SPEC-0040).
/// Agrupa múltiplas doses e permite sinalização profissional de "Não aplicável".
/// </summary>
public sealed class PatientVaccineRecord : Entity
{
    private readonly List<PatientVaccineDose> _doses = [];

    private PatientVaccineRecord()
    {
    }

    public Guid ClinicId { get; private set; }
    public Guid PatientId { get; private set; }
    public Guid VaccineCatalogId { get; private set; }

    public bool MarkedNotApplicable { get; private set; }
    public string? NotApplicableJustification { get; private set; }
    public Guid? NotApplicableByProfessionalId { get; private set; }
    public string? NotApplicableByProfessionalName { get; private set; }
    public DateTimeOffset? NotApplicableAt { get; private set; }

    public VaccineCatalog VaccineCatalog { get; private set; } = null!;
    public IReadOnlyList<PatientVaccineDose> Doses => _doses;

    public static PatientVaccineRecord Create(
        Guid clinicId,
        Guid patientId,
        Guid vaccineCatalogId,
        DateTimeOffset now)
    {
        if (clinicId == Guid.Empty)
        {
            throw new ArgumentException("A clínica é obrigatória.", nameof(clinicId));
        }

        if (patientId == Guid.Empty)
        {
            throw new ArgumentException("A paciente é obrigatória.", nameof(patientId));
        }

        if (vaccineCatalogId == Guid.Empty)
        {
            throw new ArgumentException("A vacina do catálogo é obrigatória.", nameof(vaccineCatalogId));
        }

        var entity = new PatientVaccineRecord
        {
            ClinicId = clinicId,
            PatientId = patientId,
            VaccineCatalogId = vaccineCatalogId
        };

        entity.MarkCreated(now);
        return entity;
    }

    public void MarkNotApplicable(
        Guid professionalId,
        string professionalName,
        string justification,
        DateTimeOffset now)
    {
        if (professionalId == Guid.Empty)
        {
            throw new ArgumentException("O profissional responsável é obrigatório.", nameof(professionalId));
        }

        if (string.IsNullOrWhiteSpace(justification))
        {
            throw new ArgumentException("A justificativa clínica é obrigatória ao marcar como não aplicável.", nameof(justification));
        }

        MarkedNotApplicable = true;
        NotApplicableJustification = justification.Trim();
        NotApplicableByProfessionalId = professionalId;
        NotApplicableByProfessionalName = professionalName.Trim();
        NotApplicableAt = now;
        MarkUpdated(now);
    }

    public void ClearNotApplicable(DateTimeOffset now)
    {
        if (!MarkedNotApplicable)
        {
            return;
        }

        MarkedNotApplicable = false;
        NotApplicableJustification = null;
        NotApplicableByProfessionalId = null;
        NotApplicableByProfessionalName = null;
        NotApplicableAt = null;
        MarkUpdated(now);
    }
}
