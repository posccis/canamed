using Canamed.Domain.MedicalRecords;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Canamed.Infrastructure.Persistence.Configurations;

public sealed class VaccineRecordAttachmentConfiguration : IEntityTypeConfiguration<VaccineRecordAttachment>
{
    public void Configure(EntityTypeBuilder<VaccineRecordAttachment> builder)
    {
        builder.ToTable("vaccine_record_attachments");

        builder.HasKey(a => a.Id);

        builder.Property(a => a.ClinicId).IsRequired();
        builder.Property(a => a.PatientId).IsRequired();
        builder.Property(a => a.PatientVaccineDoseId).IsRequired();

        builder.Property(a => a.FileName).HasMaxLength(255).IsRequired();
        builder.Property(a => a.ContentType).HasMaxLength(100).IsRequired();
        builder.Property(a => a.FileSizeBytes).IsRequired();
        builder.Property(a => a.FileHash).HasMaxLength(64).IsRequired();
        builder.Property(a => a.StoragePath).HasMaxLength(500).IsRequired();

        builder.Property(a => a.UploadedByActorType).HasMaxLength(32).IsRequired();
        builder.Property(a => a.UploadedByActorId).HasMaxLength(100).IsRequired();
        builder.Property(a => a.UploadedByActorName).HasMaxLength(150).IsRequired();
        builder.Property(a => a.IsActive).IsRequired().HasDefaultValue(true);

        builder.Property(a => a.CreatedAt).IsRequired();
        builder.Property(a => a.UpdatedAt).IsRequired();

        builder.HasIndex(a => new { a.ClinicId, a.PatientId });
        builder.HasIndex(a => a.PatientVaccineDoseId);
    }
}
