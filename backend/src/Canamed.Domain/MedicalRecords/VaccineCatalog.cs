using Canamed.Domain.Common;

namespace Canamed.Domain.MedicalRecords;

/// <summary>
/// Catálogo estruturado de vacinas com código estável e classificação gestacional (SPEC-0040).
/// </summary>
public sealed class VaccineCatalog : Entity
{
    private readonly List<VaccineRecommendation> _recommendations = [];

    private VaccineCatalog()
    {
    }

    public string Code { get; private set; } = null!;
    public string OfficialName { get; private set; } = null!;
    public string DisplayName { get; private set; } = null!;
    public string Acronym { get; private set; } = null!;
    public string Description { get; private set; } = null!;
    public string PreventedDiseases { get; private set; } = null!;
    public VaccineCategory Category { get; private set; }
    public PregnancyVaccineClassification PregnancyClassification { get; private set; }
    public bool IsActive { get; private set; } = true;
    public int DisplayOrder { get; private set; }

    public IReadOnlyList<VaccineRecommendation> Recommendations => _recommendations;

    public static VaccineCatalog Create(
        string code,
        string officialName,
        string displayName,
        string acronym,
        string description,
        string preventedDiseases,
        VaccineCategory category,
        PregnancyVaccineClassification pregnancyClassification,
        int displayOrder,
        DateTimeOffset now,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            throw new ArgumentException("O código estável da vacina é obrigatório.", nameof(code));
        }

        if (string.IsNullOrWhiteSpace(officialName))
        {
            throw new ArgumentException("O nome oficial da vacina é obrigatório.", nameof(officialName));
        }

        if (string.IsNullOrWhiteSpace(displayName))
        {
            throw new ArgumentException("O nome de exibição da vacina é obrigatório.", nameof(displayName));
        }

        var entity = new VaccineCatalog
        {
            Code = code.Trim().ToUpperInvariant(),
            OfficialName = officialName.Trim(),
            DisplayName = displayName.Trim(),
            Acronym = string.IsNullOrWhiteSpace(acronym) ? code.Trim().ToUpperInvariant() : acronym.Trim(),
            Description = description?.Trim() ?? string.Empty,
            PreventedDiseases = preventedDiseases?.Trim() ?? string.Empty,
            Category = category,
            PregnancyClassification = pregnancyClassification,
            DisplayOrder = displayOrder,
            IsActive = isActive
        };

        entity.MarkCreated(now);
        return entity;
    }

    public void UpdateMetadata(
        string officialName,
        string displayName,
        string acronym,
        string description,
        string preventedDiseases,
        VaccineCategory category,
        PregnancyVaccineClassification pregnancyClassification,
        int displayOrder,
        bool isActive,
        DateTimeOffset now)
    {
        OfficialName = officialName.Trim();
        DisplayName = displayName.Trim();
        Acronym = acronym.Trim();
        Description = description?.Trim() ?? string.Empty;
        PreventedDiseases = preventedDiseases?.Trim() ?? string.Empty;
        Category = category;
        PregnancyClassification = pregnancyClassification;
        DisplayOrder = displayOrder;
        IsActive = isActive;
        MarkUpdated(now);
    }
}
