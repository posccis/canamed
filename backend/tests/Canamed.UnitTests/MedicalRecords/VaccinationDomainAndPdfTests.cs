using System.Text;
using Canamed.Application.MedicalRecords;
using Canamed.Application.MedicalRecords.Services;
using Canamed.Domain.Agenda;
using Canamed.Domain.MedicalRecords;
using Xunit;

namespace Canamed.UnitTests.MedicalRecords;

public sealed class VaccinationDomainAndPdfTests
{
    [Fact]
    public void CreateByPatient_DeveIniciarComoPatientReportedEPendingReview_EPermitirEdicaoAntesDaValidacao()
    {
        var clinicId = Guid.NewGuid();
        var patientId = Guid.NewGuid();
        var recordId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        var dose = PatientVaccineDose.CreateByPatient(
            recordId,
            clinicId,
            patientId,
            doseNumber: 1,
            doseLabel: "1ª Dose",
            applicationDate: new DateOnly(2026, 9, 10),
            gestationalWeekAtApplication: 22,
            isPrePregnancy: false,
            pregnancyReferenceDum: new DateOnly(2026, 4, 10),
            applicationSite: "Deltoide esquerdo",
            healthUnit: "UBS Boa Viagem",
            batchNumber: "LOT-2026",
            manufacturer: "Butantan",
            notes: "Sem reações",
            patientName: "Ana Paula",
            now: now);

        Assert.Equal(VaccineRecordOrigin.PatientReported, dose.Origin);
        Assert.Equal(VaccineValidationStatus.PendingReview, dose.ValidationStatus);
        Assert.Null(dose.ValidatedAt);

        dose.UpdateByPatient(
            1,
            "1ª Dose",
            new DateOnly(2026, 9, 11),
            22,
            false,
            "Deltoide direito",
            "UBS Boa Viagem",
            "LOT-2026B",
            "Butantan",
            "Data corrigida",
            now.AddMinutes(5));

        Assert.Equal(new DateOnly(2026, 9, 11), dose.ApplicationDate);
        Assert.Equal(VaccineValidationStatus.PendingReview, dose.ValidationStatus);
    }

    [Fact]
    public void UpdateByPatient_AposValidacaoProfissional_DeveLancarInvalidOperationException()
    {
        var now = DateTimeOffset.UtcNow;
        var dose = PatientVaccineDose.CreateByPatient(
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            1,
            "Dose única",
            new DateOnly(2026, 9, 15),
            24,
            false,
            null,
            null,
            "Clínica",
            null,
            null,
            null,
            "Mariana",
            now);

        var profId = Guid.NewGuid();
        dose.Validate(profId, "Dra. Camila", "Comprovante conferido", now.AddHours(1));

        Assert.Equal(VaccineValidationStatus.Validated, dose.ValidationStatus);
        Assert.Equal(profId, dose.ValidatedByProfessionalId);
        Assert.Equal("Dra. Camila", dose.ValidatedByProfessionalName);

        Assert.Throws<InvalidOperationException>(() =>
            dose.UpdateByPatient(1, "Dose única", new DateOnly(2026, 9, 16), 24, false, null, null, null, null, null, now.AddHours(2)));
    }

    [Fact]
    public void MarkNotApplicable_SemJustificativa_DeveLancarArgumentException()
    {
        var record = PatientVaccineRecord.Create(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), DateTimeOffset.UtcNow);

        Assert.Throws<ArgumentException>(() =>
            record.MarkNotApplicable(Guid.NewGuid(), "Dra. Camila", "   ", DateTimeOffset.UtcNow));

        record.MarkNotApplicable(Guid.NewGuid(), "Dra. Camila", "Paciente já imunizada com anti-HBs reagente", DateTimeOffset.UtcNow);
        Assert.True(record.MarkedNotApplicable);
    }

    [Fact]
    public void PrenatalCardPdfGenerator_ComDadosReaisDeVacinas_DeveRefletirStatusValidadoEPendenteSemInventarAplicacoes()
    {
        var clinicId = Guid.NewGuid();
        var patient = Patient.Create(clinicId, "Juliana Costa", "81999990000", DateTimeOffset.UtcNow);
        var now = DateTimeOffset.UtcNow;

        var dtpaCatalog = new VaccineCatalogItemDto(
            Guid.NewGuid(), "DTPA", "Vacina dTpa", "dTpa", "dTpa", "Coqueluche", "Difteria, Tétano e Coqueluche",
            VaccineCategory.RoutinePregnant, PregnancyVaccineClassification.Recommended, true, 1, null);

        var fluCatalog = new VaccineCatalogItemDto(
            Guid.NewGuid(), "INFLUENZA", "Vacina Influenza", "Influenza", "Flu", "Gripe", "Influenza",
            VaccineCategory.RoutinePregnant, PregnancyVaccineClassification.Recommended, true, 2, null);

        var items = new List<PatientVaccineCardItemDto>
        {
            new(
                dtpaCatalog,
                Guid.NewGuid(),
                false,
                null,
                null,
                null,
                "validado",
                [
                    new PatientVaccineDoseDto(
                        Guid.NewGuid(), Guid.NewGuid(), null, 1, "Dose unica", new DateOnly(2026, 9, 20), 22, false, null,
                        "Deltoide", "UBS Centro", "L123", "Butantan", null,
                        VaccineRecordOrigin.ProfessionalRecorded, VaccineValidationStatus.Validated,
                        Guid.NewGuid(), "Dra. Camila", now, "Validado", null, "Dra. Camila", now, now, [])
                ]),
            new(
                fluCatalog,
                null,
                false,
                null,
                null,
                null,
                "nao_informado",
                [])
        };

        var pdfBytes = PrenatalCardPdfGenerator.Generate(patient, null, [], "CANA MED MULHER", items);
        var pdfString = Encoding.Latin1.GetString(pdfBytes);

        Assert.Contains("[VALIDADO] dTpa", pdfString);
        Assert.Contains("20/09/2026", pdfString);
        Assert.Contains("[ ] Influenza", pdfString);
        Assert.Contains("Nao informado", pdfString);
    }
}
