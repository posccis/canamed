using Canamed.Domain.MedicalRecords;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Canamed.Infrastructure.Persistence.Configurations;

public sealed class VaccineRecordAuditConfiguration : IEntityTypeConfiguration<VaccineRecordAudit>
{
    public void Configure(EntityTypeBuilder<VaccineRecordAudit> builder)
    {
        builder.ToTable("vaccine_record_audits");

        builder.HasKey(a => a.Id);

        builder.Property(a => a.ClinicId).IsRequired();
        builder.Property(a => a.PatientId).IsRequired();
        builder.Property(a => a.PatientVaccineRecordId).IsRequired();
        builder.Property(a => a.PatientVaccineDoseId);

        builder.Property(a => a.Action).HasMaxLength(64).IsRequired();
        builder.Property(a => a.ActorType).HasMaxLength(32).IsRequired();
        builder.Property(a => a.ActorId).HasMaxLength(100).IsRequired();
        builder.Property(a => a.ActorName).HasMaxLength(150).IsRequired();
        builder.Property(a => a.ProfessionalRegistration).HasMaxLength(80);
        builder.Property(a => a.Justification).HasMaxLength(1000);
        builder.Property(a => a.PreviousStateJson).HasColumnType("jsonb");
        builder.Property(a => a.NewStateJson).HasColumnType("jsonb");
        builder.Property(a => a.OccurredAt).IsRequired();
        builder.Property(a => a.CreatedAt).IsRequired();
        builder.Property(a => a.UpdatedAt).IsRequired();

        builder.HasIndex(a => new { a.ClinicId, a.PatientId, a.OccurredAt });
        builder.HasIndex(a => a.PatientVaccineRecordId);
        builder.HasIndex(a => a.PatientVaccineDoseId);
    }
}
