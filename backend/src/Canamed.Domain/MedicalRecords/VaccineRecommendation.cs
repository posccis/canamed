using Canamed.Domain.Common;

namespace Canamed.Domain.MedicalRecords;

/// <summary>
/// Recomendação e esquema vacinal versionado por calendário oficial (SPEC-0040).
/// Permite atualização normativa sem recompilação da aplicação.
/// </summary>
public sealed class VaccineRecommendation : Entity
{
    private VaccineRecommendation()
    {
    }

    public Guid VaccineCatalogId { get; private set; }
    public string CalendarVersion { get; private set; } = null!;
    public string Source { get; private set; } = null!;
    public string RecommendedScheme { get; private set; } = null!;
    public int? RecommendedDosesCount { get; private set; }
    public int? MinGestationalWeek { get; private set; }
    public int? MaxGestationalWeek { get; private set; }
    public int? IntervalDays { get; private set; }
    public VaccineRecurrenceRule RecurrenceRule { get; private set; }
    public string? ClinicalGuidance { get; private set; }
    public DateOnly EffectiveFrom { get; private set; }
    public DateOnly? EffectiveTo { get; private set; }
    public bool IsActive { get; private set; } = true;

    public VaccineCatalog VaccineCatalog { get; private set; } = null!;

    public static VaccineRecommendation Create(
        Guid vaccineCatalogId,
        string calendarVersion,
        string source,
        string recommendedScheme,
        int? recommendedDosesCount,
        int? minGestationalWeek,
        int? maxGestationalWeek,
        int? intervalDays,
        VaccineRecurrenceRule recurrenceRule,
        string? clinicalGuidance,
        DateOnly effectiveFrom,
        DateOnly? effectiveTo,
        DateTimeOffset now,
        bool isActive = true)
    {
        if (vaccineCatalogId == Guid.Empty)
        {
            throw new ArgumentException("A referência ao catálogo de vacina é obrigatória.", nameof(vaccineCatalogId));
        }

        if (string.IsNullOrWhiteSpace(calendarVersion))
        {
            throw new ArgumentException("A versão do calendário é obrigatória.", nameof(calendarVersion));
        }

        if (string.IsNullOrWhiteSpace(source))
        {
            throw new ArgumentException("A fonte da recomendação é obrigatória.", nameof(source));
        }

        if (string.IsNullOrWhiteSpace(recommendedScheme))
        {
            throw new ArgumentException("O esquema recomendado é obrigatório.", nameof(recommendedScheme));
        }

        var entity = new VaccineRecommendation
        {
            VaccineCatalogId = vaccineCatalogId,
            CalendarVersion = calendarVersion.Trim(),
            Source = source.Trim(),
            RecommendedScheme = recommendedScheme.Trim(),
            RecommendedDosesCount = recommendedDosesCount,
            MinGestationalWeek = minGestationalWeek,
            MaxGestationalWeek = maxGestationalWeek,
            IntervalDays = intervalDays,
            RecurrenceRule = recurrenceRule,
            ClinicalGuidance = string.IsNullOrWhiteSpace(clinicalGuidance) ? null : clinicalGuidance.Trim(),
            EffectiveFrom = effectiveFrom,
            EffectiveTo = effectiveTo,
            IsActive = isActive
        };

        entity.MarkCreated(now);
        return entity;
    }

    public bool IsEffectiveOn(DateOnly date) =>
        IsActive && date >= EffectiveFrom && (EffectiveTo is null || date <= EffectiveTo.Value);
}
