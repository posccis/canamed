using Canamed.Domain.Common;

namespace Canamed.Domain.MedicalRecords;

/// <summary>
/// Comprovante ou fotografia do cartão de vacinação anexado a uma dose (SPEC-0040).
/// Armazenado via IFileStorage com integridade SHA-256.
/// </summary>
public sealed class VaccineRecordAttachment : Entity
{
    private VaccineRecordAttachment()
    {
    }

    public Guid ClinicId { get; private set; }
    public Guid PatientId { get; private set; }
    public Guid PatientVaccineDoseId { get; private set; }

    public string FileName { get; private set; } = null!;
    public string ContentType { get; private set; } = null!;
    public long FileSizeBytes { get; private set; }
    public string FileHash { get; private set; } = null!;
    public string StoragePath { get; private set; } = null!;

    public string UploadedByActorType { get; private set; } = null!;
    public string UploadedByActorId { get; private set; } = null!;
    public string UploadedByActorName { get; private set; } = null!;
    public bool IsActive { get; private set; } = true;

    public PatientVaccineDose PatientVaccineDose { get; private set; } = null!;

    public static VaccineRecordAttachment Create(
        Guid clinicId,
        Guid patientId,
        Guid patientVaccineDoseId,
        string fileName,
        string contentType,
        long fileSizeBytes,
        string fileHash,
        string storagePath,
        string uploadedByActorType,
        string uploadedByActorId,
        string uploadedByActorName,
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

        if (patientVaccineDoseId == Guid.Empty)
        {
            throw new ArgumentException("A dose vacinal é obrigatória.", nameof(patientVaccineDoseId));
        }

        if (string.IsNullOrWhiteSpace(fileName))
        {
            throw new ArgumentException("O nome do arquivo é obrigatório.", nameof(fileName));
        }

        if (string.IsNullOrWhiteSpace(contentType))
        {
            throw new ArgumentException("O tipo MIME é obrigatório.", nameof(contentType));
        }

        if (fileSizeBytes <= 0)
        {
            throw new ArgumentException("O tamanho do arquivo deve ser maior que zero.", nameof(fileSizeBytes));
        }

        if (string.IsNullOrWhiteSpace(fileHash))
        {
            throw new ArgumentException("O hash SHA-256 do arquivo é obrigatório.", nameof(fileHash));
        }

        if (string.IsNullOrWhiteSpace(storagePath))
        {
            throw new ArgumentException("O caminho de armazenamento é obrigatório.", nameof(storagePath));
        }

        var attachment = new VaccineRecordAttachment
        {
            ClinicId = clinicId,
            PatientId = patientId,
            PatientVaccineDoseId = patientVaccineDoseId,
            FileName = Path.GetFileName(fileName.Trim()),
            ContentType = contentType.Trim().ToLowerInvariant(),
            FileSizeBytes = fileSizeBytes,
            FileHash = fileHash.Trim(),
            StoragePath = storagePath.Trim(),
            UploadedByActorType = uploadedByActorType.Trim(),
            UploadedByActorId = uploadedByActorId.Trim(),
            UploadedByActorName = uploadedByActorName.Trim(),
            IsActive = true
        };

        attachment.MarkCreated(now);
        return attachment;
    }

    public void Deactivate(DateTimeOffset now)
    {
        IsActive = false;
        MarkUpdated(now);
    }
}
