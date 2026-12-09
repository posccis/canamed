using Canamed.Domain.MedicalRecords;

namespace Canamed.Application.MedicalRecords;

/// <summary>
/// Repositório de catálogo vacinal, recomendações versionadas, doses da paciente,
/// comprovantes e trilha de auditoria (SPEC-0040).
/// </summary>
public interface IVaccineRepository
{
    Task EnsureCatalogSeededAsync(DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<VaccineCatalog>> ListCatalogAsync(bool includeInactive, CancellationToken cancellationToken = default);
    Task<VaccineCatalog?> FindCatalogByCodeAsync(string code, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PatientVaccineRecord>> ListPatientRecordsAsync(
        Guid clinicId,
        Guid patientId,
        CancellationToken cancellationToken = default);

    Task<PatientVaccineRecord?> FindPatientRecordAsync(
        Guid clinicId,
        Guid patientId,
        Guid vaccineCatalogId,
        CancellationToken cancellationToken = default);

    Task<PatientVaccineDose?> FindDoseAsync(
        Guid clinicId,
        Guid patientId,
        Guid doseId,
        CancellationToken cancellationToken = default);

    Task<VaccineRecordAttachment?> FindAttachmentAsync(
        Guid clinicId,
        Guid patientId,
        Guid attachmentId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<VaccineRecordAudit>> ListAuditHistoryAsync(
        Guid clinicId,
        Guid patientId,
        CancellationToken cancellationToken = default);

    void AddPatientRecord(PatientVaccineRecord record);
    void AddDose(PatientVaccineDose dose);
    void AddAttachment(VaccineRecordAttachment attachment);
    void AddAudit(VaccineRecordAudit audit);
}
