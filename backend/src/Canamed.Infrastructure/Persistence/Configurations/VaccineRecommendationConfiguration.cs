using Canamed.Domain.MedicalRecords;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Canamed.Infrastructure.Persistence.Configurations;

public sealed class VaccineRecommendationConfiguration : IEntityTypeConfiguration<VaccineRecommendation>
{
    public void Configure(EntityTypeBuilder<VaccineRecommendation> builder)
    {
        builder.ToTable("vaccine_recommendations");

        builder.HasKey(r => r.Id);

        builder.Property(r => r.VaccineCatalogId).IsRequired();
        builder.Property(r => r.CalendarVersion).HasMaxLength(32).IsRequired();
        builder.Property(r => r.Source).HasMaxLength(250).IsRequired();
        builder.Property(r => r.RecommendedScheme).HasMaxLength(500).IsRequired();
        builder.Property(r => r.RecommendedDosesCount);
        builder.Property(r => r.MinGestationalWeek);
        builder.Property(r => r.MaxGestationalWeek);
        builder.Property(r => r.IntervalDays);
        builder.Property(r => r.RecurrenceRule).HasConversion<string>().HasMaxLength(40).IsRequired();
        builder.Property(r => r.ClinicalGuidance).HasMaxLength(2000);
        builder.Property(r => r.EffectiveFrom).IsRequired();
        builder.Property(r => r.EffectiveTo);
        builder.Property(r => r.IsActive).IsRequired().HasDefaultValue(true);
        builder.Property(r => r.CreatedAt).IsRequired();
        builder.Property(r => r.UpdatedAt).IsRequired();

        builder.HasIndex(r => new { r.VaccineCatalogId, r.IsActive, r.EffectiveFrom });
        builder.HasIndex(r => new { r.CalendarVersion, r.IsActive });
    }
}
