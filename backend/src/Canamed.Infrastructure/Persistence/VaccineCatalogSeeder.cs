using Canamed.Domain.MedicalRecords;
using Microsoft.EntityFrameworkCore;

namespace Canamed.Infrastructure.Persistence;

/// <summary>
/// Seed idempotente do Catálogo Nacional de Vacinação da Gestante (Ministério da Saúde 2026).
/// Garante que as vacinas e recomendações iniciais existam sem transformar o catálogo em enum rígido.
/// </summary>
public static class VaccineCatalogSeeder
{
    private const string CalendarVersion2026 = "2026.1";
    private const string SourceMs2026 = "Calendário Nacional de Vacinação 2026 — Ministério da Saúde";
    private static readonly DateOnly EffectiveFrom2026 = new(2026, 1, 1);

    public static async Task EnsureSeededAsync(
        CanamedDbContext dbContext,
        DateTimeOffset now,
        CancellationToken cancellationToken = default)
    {
        if (await dbContext.VaccineCatalogs.AnyAsync(cancellationToken))
        {
            return;
        }

        var entries = BuildCatalogEntries(now);
        foreach (var (catalog, recommendation) in entries)
        {
            dbContext.VaccineCatalogs.Add(catalog);
            dbContext.VaccineRecommendations.Add(recommendation);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static List<(VaccineCatalog Catalog, VaccineRecommendation Recommendation)> BuildCatalogEntries(DateTimeOffset now)
    {
        var list = new List<(VaccineCatalog, VaccineRecommendation)>();

        void Add(
            string code,
            string officialName,
            string displayName,
            string acronym,
            string description,
            string preventedDiseases,
            VaccineCategory category,
            PregnancyVaccineClassification classification,
            int order,
            string scheme,
            int? dosesCount,
            int? minWeek,
            int? maxWeek,
            int? intervalDays,
            VaccineRecurrenceRule recurrence,
            string? guidance)
        {
            var cat = VaccineCatalog.Create(
                code, officialName, displayName, acronym, description, preventedDiseases,
                category, classification, order, now);

            var rec = VaccineRecommendation.Create(
                cat.Id, CalendarVersion2026, SourceMs2026, scheme, dosesCount,
                minWeek, maxWeek, intervalDays, recurrence, guidance,
                EffectiveFrom2026, null, now);

            list.Add((cat, rec));
        }

        // 5.1 Vacinas do Calendário Nacional de Gestantes (MS 2026)
        Add("HEPATITE_B", "Vacina Hepatite B (recombinante)", "Hepatite B", "Hep B",
            "Imunização contra o vírus da Hepatite B; segura em qualquer idade gestacional.",
            "Hepatite B", VaccineCategory.RoutinePregnant, PregnancyVaccineClassification.Recommended, 1,
            "3 doses (0, 1 e 6 meses), conforme histórico vacinal prévio.", 3, null, null, 30,
            VaccineRecurrenceRule.OncePerLifetimeOrHistory,
            "Iniciar ou completar esquema em gestantes não vacinadas ou com histórico desconhecido.");

        Add("DT", "Vacina Dupla Adulto (dT)", "dT — Dupla Adulto", "dT",
            "Proteção contra difteria e tétano para compor ou completar esquema básico.",
            "Difteria e Tétano", VaccineCategory.RoutinePregnant, PregnancyVaccineClassification.Recommended, 2,
            "3 doses (0, 2 e 4 meses), conforme histórico vacinal; substituir uma dose por dTpa a partir da 20ª semana.", 3, null, null, 60,
            VaccineRecurrenceRule.OncePerLifetimeOrHistory,
            "Avaliar carteira prévia. Se esquema completo há menos de 5 anos, administrar apenas dTpa a partir da 20ª semana.");

        Add("INFLUENZA", "Vacina Influenza Trivalente (fragmentada, inativada)", "Influenza Trivalente", "Influenza",
            "Proteção materna e neonatal contra formas graves de gripe em qualquer trimestre.",
            "Influenza (Gripe Sazonal)", VaccineCategory.RoutinePregnant, PregnancyVaccineClassification.Recommended, 3,
            "1 dose por temporada (anual), em qualquer idade gestacional.", 1, null, null, null,
            VaccineRecurrenceRule.PerSeason,
            "Recomendada em qualquer período da gestação durante a campanha sazonal ou disponibilidade.");

        Add("COVID_19", "Vacina Covid-19", "Covid-19", "Covid-19",
            "Prevenção de formas graves e hospitalizações por SARS-CoV-2 na gestação.",
            "Covid-19 (SARS-CoV-2)", VaccineCategory.RoutinePregnant, PregnancyVaccineClassification.Recommended, 4,
            "1 dose a cada gestação, em qualquer trimestre.", 1, null, null, null,
            VaccineRecurrenceRule.PerPregnancy,
            "Gestantes compõem grupo prioritário; administrar dose recomendada da formulação vigente.");

        Add("DTPA", "Vacina Tríplice Bacteriana Acelular do Adulto (dTpa)", "dTpa — Tríplice Bacteriana Acelular", "dTpa",
            "Transferência transplacentária de anticorpos para proteção do recém-nascido contra coqueluche.",
            "Difteria, Tétano e Coqueluche", VaccineCategory.RoutinePregnant, PregnancyVaccineClassification.Recommended, 5,
            "1 dose a partir da 20ª semana, em cada gestação.", 1, 20, null, null,
            VaccineRecurrenceRule.PerPregnancy,
            "Indispensável em todas as gestações a partir da 20ª semana, independentemente de doses prévias.");

        Add("VSR", "Vacina Vírus Sincicial Respiratório (recombinante)", "VSR — Vírus Sincicial Respiratório", "VSR",
            "Imunização materna para proteção passiva do lactente contra bronquiolite e pneumonia por VSR.",
            "Bronquiolite e infecção grave por VSR no lactente", VaccineCategory.RoutinePregnant, PregnancyVaccineClassification.Recommended, 6,
            "1 dose a partir da 28ª semana, em cada gestação.", 1, 28, null, null,
            VaccineRecurrenceRule.PerPregnancy,
            "Administrar preferencialmente a partir da 28ª semana gestacional conforme diretriz vigente do MS.");

        Add("FEBRE_AMARELA", "Vacina Febre Amarela (atenuada)", "Febre Amarela", "FA",
            "Uso excepcional na gestação por conter vírus vivo atenuado.",
            "Febre Amarela", VaccineCategory.RoutinePregnant, PregnancyVaccineClassification.RiskBenefitEvaluation, 7,
            "Uso excepcional, conforme histórico vacinal e avaliação médica de risco-benefício epidemiológico.", null, null, null, null,
            VaccineRecurrenceRule.RiskEvaluation,
            "Não administrar de rotina na gestação. Avaliar exclusivamente em situações de surto ou risco epidemiológico elevado.");

        // 5.2 Vacinas em Situações Especiais
        Add("HEPATITE_A", "Vacina Hepatite A (inativada)", "Hepatite A", "Hep A",
            "Indicada apenas em situações clínicas ou epidemiológicas específicas.",
            "Hepatite A", VaccineCategory.SpecialSituation, PregnancyVaccineClassification.SpecialClinicalIndication, 8,
            "Esquema conforme avaliação médica e indicação epidemiológica (CRIE/situações especiais).", 2, null, null, 180,
            VaccineRecurrenceRule.RiskEvaluation,
            "Indicação condicionada à avaliação profissional (exposição ocupacional, surtos ou hepatopatia crônica).");

        Add("PNEUMOCOCICA", "Vacinas Pneumocócicas (VPC13/VPP23)", "Pneumocócicas", "Pneumo",
            "Indicada para gestantes com comorbidades ou condições de risco clínico.",
            "Doença pneumocócica invasiva e pneumonia", VaccineCategory.SpecialSituation, PregnancyVaccineClassification.SpecialClinicalIndication, 9,
            "Esquema condicionado a comorbidades ou indicação clínica especial.", null, null, null, null,
            VaccineRecurrenceRule.RiskEvaluation,
            "Avaliar indicação em gestantes imunossuprimidas, cardiopatas, pneumopatas ou com asplenia.");

        Add("MENINGOCOCICA_ACWY_C", "Vacinas Meningocócicas Conjugadas (ACWY / C)", "Meningocócicas Conjugadas ACWY/C", "Men ACWY/C",
            "Indicada mediante risco epidemiológico ou condição clínica especial.",
            "Doença meningocócica (sorogrupos A, C, W, Y)", VaccineCategory.SpecialSituation, PregnancyVaccineClassification.SpecialClinicalIndication, 10,
            "Conforme indicação epidemiológica ou avaliação médica.", 1, null, null, null,
            VaccineRecurrenceRule.RiskEvaluation,
            "Indicação condicionada à avaliação profissional e cenário epidemiológico.");

        Add("RAIVA_PRE_EXPOSICAO", "Vacina Raiva (inativada) — Pré-exposição", "Raiva Pré-exposição", "Raiva",
            "Indicada exclusivamente em exposição ocupacional ou risco de contato com vírus rábico.",
            "Raiva humana", VaccineCategory.SpecialSituation, PregnancyVaccineClassification.SpecialClinicalIndication, 11,
            "Esquema pré-exposição apenas sob risco ocupacional ou indicação médica formal.", null, null, null, null,
            VaccineRecurrenceRule.RiskEvaluation,
            "Não é contraindicação em pós-exposição; pré-exposição depende de avaliação de risco profissional.");

        // 5.3 Vacinas Contraindicadas Durante a Gestação
        Add("TRIPLICE_VIRAL", "Vacina Tríplice Viral (Sarampo, Caxumba e Rubéola — atenuada)", "Tríplice Viral (SCR)", "SCR",
            "Vacina de vírus vivo atenuado — contraindicada durante a gestação.",
            "Sarampo, Caxumba e Rubéola", VaccineCategory.ContraindicatedInPregnancy, PregnancyVaccineClassification.Contraindicated, 12,
            "Contraindicada durante a gestação. Registrar apenas histórico prévio ou programar para o pós-parto.", 2, null, null, 30,
            VaccineRecurrenceRule.Contraindicated,
            "Se suscetível, orientar vacinação no puerpério (pós-parto) e evitar gravidez por 30 dias após aplicação.");

        Add("VARICELA", "Vacina Varicela (atenuada)", "Varicela (Catapora)", "Varicela",
            "Vacina de vírus vivo atenuado — contraindicada durante a gestação.",
            "Varicela (Catapora)", VaccineCategory.ContraindicatedInPregnancy, PregnancyVaccineClassification.Contraindicated, 13,
            "Contraindicada durante a gestação. Avaliar histórico prévio ou programar no pós-parto.", 2, null, null, 30,
            VaccineRecurrenceRule.Contraindicated,
            "Registrar apenas doses recebidas antes da gestação; vacinar suscetíveis no pós-parto.");

        Add("HPV", "Vacina Papilomavírus Humano (HPV4/HPV9)", "HPV", "HPV",
            "Não recomendada durante a gestação; suspender esquema em andamento.",
            "Infecções por HPV e lesões precursoras de câncer do colo do útero", VaccineCategory.ContraindicatedInPregnancy, PregnancyVaccineClassification.Contraindicated, 14,
            "Contraindicada na gestação. Completar esquema restante após o parto.", 3, null, null, null,
            VaccineRecurrenceRule.Contraindicated,
            "Se iniciada antes da gravidez, não há indicação de interrupção da gestação, mas as doses restantes devem aguardar o puerpério.");

        Add("DENGUE", "Vacina Dengue (atenuada)", "Dengue", "Dengue",
            "Vacina de vírus vivo atenuado — contraindicada durante a gestação.",
            "Dengue (sorotipos 1, 2, 3 e 4)", VaccineCategory.ContraindicatedInPregnancy, PregnancyVaccineClassification.Contraindicated, 15,
            "Contraindicada durante a gestação. Registrar apenas histórico anterior à gravidez.", 2, null, null, 90,
            VaccineRecurrenceRule.Contraindicated,
            "Não administrar em gestantes; orientar avaliação para o período pós-parto quando indicado.");

        return list;
    }
}
