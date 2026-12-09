using Canamed.Domain.MedicalRecords;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Canamed.Infrastructure.Persistence.Configurations;

public sealed class PatientVaccineDoseConfiguration : IEntityTypeConfiguration<PatientVaccineDose>
{
    public void Configure(EntityTypeBuilder<PatientVaccineDose> builder)
    {
        builder.ToTable("patient_vaccine_doses");

        builder.HasKey(d => d.Id);

        builder.Property(d => d.PatientVaccineRecordId).IsRequired();
        builder.Property(d => d.ClinicId).IsRequired();
        builder.Property(d => d.PatientId).IsRequired();
        builder.Property(d => d.MedicalRecordId);

        builder.Property(d => d.DoseNumber).IsRequired();
        builder.Property(d => d.DoseLabel).HasMaxLength(80).IsRequired();
        builder.Property(d => d.ApplicationDate);
        builder.Property(d => d.GestationalWeekAtApplication);
        builder.Property(d => d.IsPrePregnancy).IsRequired().HasDefaultValue(false);
        builder.Property(d => d.PregnancyReferenceDum);

        builder.Property(d => d.ApplicationSite).HasMaxLength(120);
        builder.Property(d => d.HealthUnit).HasMaxLength(200);
        builder.Property(d => d.BatchNumber).HasMaxLength(80);
        builder.Property(d => d.Manufacturer).HasMaxLength(120);
        builder.Property(d => d.Notes).HasMaxLength(2000);

        builder.Property(d => d.Origin).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(d => d.ValidationStatus).HasConversion<string>().HasMaxLength(32).IsRequired();

        builder.Property(d => d.ValidatedByProfessionalId);
        builder.Property(d => d.ValidatedByProfessionalName).HasMaxLength(150);
        builder.Property(d => d.ValidatedAt);
        builder.Property(d => d.ValidationNotes).HasMaxLength(1000);
        builder.Property(d => d.CorrectionReason).HasMaxLength(1000);

        builder.Property(d => d.CreatedByActorId).HasMaxLength(100).IsRequired();
        builder.Property(d => d.CreatedByActorName).HasMaxLength(150).IsRequired();
        builder.Property(d => d.CreatedAt).IsRequired();
        builder.Property(d => d.UpdatedAt).IsRequired();

        builder.HasIndex(d => new { d.ClinicId, d.PatientId, d.ApplicationDate });
        builder.HasIndex(d => new { d.ClinicId, d.ValidationStatus });
        builder.HasIndex(d => d.PatientVaccineRecordId);
        builder.HasIndex(d => d.MedicalRecordId);

        builder.HasMany(d => d.Attachments)
            .WithOne(a => a.PatientVaccineDose)
            .HasForeignKey(a => a.PatientVaccineDoseId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
