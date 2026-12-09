using Canamed.Domain.MedicalRecords;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Canamed.Infrastructure.Persistence.Configurations;

public sealed class PatientVaccineRecordConfiguration : IEntityTypeConfiguration<PatientVaccineRecord>
{
    public void Configure(EntityTypeBuilder<PatientVaccineRecord> builder)
    {
        builder.ToTable("patient_vaccine_records");

        builder.HasKey(r => r.Id);

        builder.Property(r => r.ClinicId).IsRequired();
        builder.Property(r => r.PatientId).IsRequired();
        builder.Property(r => r.VaccineCatalogId).IsRequired();
        builder.Property(r => r.MarkedNotApplicable).IsRequired().HasDefaultValue(false);
        builder.Property(r => r.NotApplicableJustification).HasMaxLength(1000);
        builder.Property(r => r.NotApplicableByProfessionalId);
        builder.Property(r => r.NotApplicableByProfessionalName).HasMaxLength(150);
        builder.Property(r => r.NotApplicableAt);
        builder.Property(r => r.CreatedAt).IsRequired();
        builder.Property(r => r.UpdatedAt).IsRequired();

        builder.HasIndex(r => new { r.ClinicId, r.PatientId, r.VaccineCatalogId }).IsUnique();
        builder.HasIndex(r => new { r.ClinicId, r.PatientId });

        builder.HasOne(r => r.VaccineCatalog)
            .WithMany()
            .HasForeignKey(r => r.VaccineCatalogId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(r => r.Doses)
            .WithOne(d => d.PatientVaccineRecord)
            .HasForeignKey(d => d.PatientVaccineRecordId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
