using Canamed.Domain.MedicalRecords;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Canamed.Infrastructure.Persistence.Configurations;

public sealed class VaccineCatalogConfiguration : IEntityTypeConfiguration<VaccineCatalog>
{
    public void Configure(EntityTypeBuilder<VaccineCatalog> builder)
    {
        builder.ToTable("vaccine_catalog");

        builder.HasKey(v => v.Id);

        builder.Property(v => v.Code).HasMaxLength(64).IsRequired();
        builder.Property(v => v.OfficialName).HasMaxLength(200).IsRequired();
        builder.Property(v => v.DisplayName).HasMaxLength(200).IsRequired();
        builder.Property(v => v.Acronym).HasMaxLength(40).IsRequired();
        builder.Property(v => v.Description).HasMaxLength(2000).IsRequired();
        builder.Property(v => v.PreventedDiseases).HasMaxLength(500).IsRequired();
        builder.Property(v => v.Category).HasConversion<string>().HasMaxLength(40).IsRequired();
        builder.Property(v => v.PregnancyClassification).HasConversion<string>().HasMaxLength(40).IsRequired();
        builder.Property(v => v.IsActive).IsRequired().HasDefaultValue(true);
        builder.Property(v => v.DisplayOrder).IsRequired();
        builder.Property(v => v.CreatedAt).IsRequired();
        builder.Property(v => v.UpdatedAt).IsRequired();

        builder.HasIndex(v => v.Code).IsUnique();
        builder.HasIndex(v => new { v.IsActive, v.Category, v.DisplayOrder });

        builder.HasMany(v => v.Recommendations)
            .WithOne(r => r.VaccineCatalog)
            .HasForeignKey(r => r.VaccineCatalogId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
