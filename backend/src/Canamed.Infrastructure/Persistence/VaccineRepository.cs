using Canamed.Application.MedicalRecords;
using Canamed.Domain.MedicalRecords;
using Microsoft.EntityFrameworkCore;

namespace Canamed.Infrastructure.Persistence;

public sealed class VaccineRepository(CanamedDbContext dbContext) : IVaccineRepository
{
    public Task EnsureCatalogSeededAsync(DateTimeOffset now, CancellationToken cancellationToken = default) =>
        VaccineCatalogSeeder.EnsureSeededAsync(dbContext, now, cancellationToken);

    public async Task<IReadOnlyList<VaccineCatalog>> ListCatalogAsync(
        bool includeInactive,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.VaccineCatalogs
            .Include(v => v.Recommendations)
            .AsNoTracking();

        if (!includeInactive)
        {
            query = query.Where(v => v.IsActive);
        }

        return await query
            .OrderBy(v => v.DisplayOrder)
            .ThenBy(v => v.DisplayName)
            .ToListAsync(cancellationToken);
    }

    public Task<VaccineCatalog?> FindCatalogByCodeAsync(
        string code,
        CancellationToken cancellationToken = default)
    {
        var normalized = code.Trim().ToUpperInvariant();
        return dbContext.VaccineCatalogs
            .Include(v => v.Recommendations)
            .FirstOrDefaultAsync(v => v.Code == normalized, cancellationToken);
    }

    public async Task<IReadOnlyList<PatientVaccineRecord>> ListPatientRecordsAsync(
        Guid clinicId,
        Guid patientId,
        CancellationToken cancellationToken = default)
    {
        return await dbContext.PatientVaccineRecords
            .Include(r => r.VaccineCatalog)
                .ThenInclude(c => c.Recommendations)
            .Include(r => r.Doses)
                .ThenInclude(d => d.Attachments)
            .Where(r => r.ClinicId == clinicId && r.PatientId == patientId)
            .ToListAsync(cancellationToken);
    }

    public Task<PatientVaccineRecord?> FindPatientRecordAsync(
        Guid clinicId,
        Guid patientId,
        Guid vaccineCatalogId,
        CancellationToken cancellationToken = default)
    {
        return dbContext.PatientVaccineRecords
            .Include(r => r.Doses)
                .ThenInclude(d => d.Attachments)
            .FirstOrDefaultAsync(
                r => r.ClinicId == clinicId && r.PatientId == patientId && r.VaccineCatalogId == vaccineCatalogId,
                cancellationToken);
    }

    public Task<PatientVaccineDose?> FindDoseAsync(
        Guid clinicId,
        Guid patientId,
        Guid doseId,
        CancellationToken cancellationToken = default)
    {
        return dbContext.PatientVaccineDoses
            .Include(d => d.Attachments)
            .Include(d => d.PatientVaccineRecord)
                .ThenInclude(r => r.VaccineCatalog)
            .FirstOrDefaultAsync(
                d => d.ClinicId == clinicId && d.PatientId == patientId && d.Id == doseId,
                cancellationToken);
    }

    public Task<VaccineRecordAttachment?> FindAttachmentAsync(
        Guid clinicId,
        Guid patientId,
        Guid attachmentId,
        CancellationToken cancellationToken = default)
    {
        return dbContext.VaccineRecordAttachments
            .FirstOrDefaultAsync(
                a => a.ClinicId == clinicId && a.PatientId == patientId && a.Id == attachmentId && a.IsActive,
                cancellationToken);
    }

    public async Task<IReadOnlyList<VaccineRecordAudit>> ListAuditHistoryAsync(
        Guid clinicId,
        Guid patientId,
        CancellationToken cancellationToken = default)
    {
        return await dbContext.VaccineRecordAudits
            .AsNoTracking()
            .Where(a => a.ClinicId == clinicId && a.PatientId == patientId)
            .OrderByDescending(a => a.OccurredAt)
            .ToListAsync(cancellationToken);
    }

    public void AddPatientRecord(PatientVaccineRecord record) => dbContext.PatientVaccineRecords.Add(record);

    public void AddDose(PatientVaccineDose dose) => dbContext.PatientVaccineDoses.Add(dose);

    public void AddAttachment(VaccineRecordAttachment attachment) => dbContext.VaccineRecordAttachments.Add(attachment);

    public void AddAudit(VaccineRecordAudit audit) => dbContext.VaccineRecordAudits.Add(audit);
}
