using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using Canamed.Application.MedicalRecords;
using Canamed.Domain.Portal;
using Canamed.Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Canamed.IntegrationTests;

public sealed class VaccinationEndpointsTests : IClassFixture<CanamedApiFactory>
{
    private readonly CanamedApiFactory _factory;

    public VaccinationEndpointsTests(CanamedApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task CatalogoVacinas2026_DeveRetornar15VacinasCategorizadas()
    {
        var client = _factory.CreateClient();
        var response = await client.GetAsync("/api/v1/vaccines/catalog");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var items = await response.Content.ReadFromJsonAsync<List<VaccineCatalogItemDto>>();
        Assert.NotNull(items);
        Assert.Equal(15, items.Count);
        Assert.Contains(items, i => i.Code == "DTPA" && i.ActiveRecommendation?.MinGestationalWeek == 20);
        Assert.Contains(items, i => i.Code == "VSR" && i.ActiveRecommendation?.MinGestationalWeek == 28);
        Assert.Contains(items, i => i.Code == "DENGUE");
    }

    [Fact]
    public async Task FluxoCompleto_PacienteRegistraComComprovante_MedicaValida_PdfEAuditoriaRefletemDadosReais_EIsolamentoMultiTenant()
    {
        // 1. Cria sessão do portal para a PatientA na Clínica A
        string portalToken;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CanamedDbContext>();
            var now = DateTimeOffset.UtcNow;
            var session = PatientPortalSession.Start(
                CanamedApiFactory.PatientAId,
                now,
                duration: TimeSpan.FromHours(2));
            db.PatientPortalSessions.Add(session);
            await db.SaveChangesAsync();
            portalToken = session.SessionToken;
        }

        // 2. Paciente registra dose de dTpa pelo Portal
        var patientClient = _factory.CreateClient();
        patientClient.DefaultRequestHeaders.Add("X-Patient-Token", portalToken);

        var registerRes = await patientClient.PostAsJsonAsync("/api/v1/portal/vaccines/doses", new
        {
            vaccineCode = "DTPA",
            doseNumber = 1,
            doseLabel = "Dose única",
            applicationDate = "2026-09-20",
            gestationalWeekAtApplication = 22,
            isPrePregnancy = false,
            pregnancyReferenceDum = "2026-04-15",
            applicationSite = "Deltoide esquerdo",
            healthUnit = "UBS Boa Viagem",
            batchNumber = "LOT2026",
            manufacturer = "Butantan",
            notes = "Aplicada sem intercorrências"
        });

        Assert.Equal(HttpStatusCode.Created, registerRes.StatusCode);
        var createdDose = await registerRes.Content.ReadFromJsonAsync<PatientVaccineDoseDto>();
        Assert.NotNull(createdDose);
        Assert.Equal("PatientReported", createdDose.Origin.ToString());
        Assert.Equal("PendingReview", createdDose.ValidationStatus.ToString());

        // 3. Paciente envia comprovante (imagem PNG mínima)
        using var formContent = new MultipartFormDataContent();
        var fileBytes = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        var byteContent = new ByteArrayContent(fileBytes);
        byteContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        formContent.Add(byteContent, "file", "cartao-vacina.png");

        var uploadRes = await patientClient.PostAsync($"/api/v1/portal/vaccines/doses/{createdDose.Id}/attachments", formContent);
        Assert.Equal(HttpStatusCode.Created, uploadRes.StatusCode);
        var uploadedAttachment = await uploadRes.Content.ReadFromJsonAsync<VaccineAttachmentDto>();
        Assert.NotNull(uploadedAttachment);

        // 4. Médica da Clínica A consulta o prontuário vacinal, baixa o comprovante e valida
        var doctorClient = _factory.CreateClient();
        doctorClient.DefaultRequestHeaders.Add("X-Canamed-User-Id", CanamedApiFactory.ProfessionalAId.ToString());
        doctorClient.DefaultRequestHeaders.Add("X-Canamed-User-Name", "Dra. Camila");
        doctorClient.DefaultRequestHeaders.Add("X-Canamed-Clinic-Id", CanamedApiFactory.ClinicAId.ToString());
        doctorClient.DefaultRequestHeaders.Add("X-Canamed-Role", "profissional");
        doctorClient.DefaultRequestHeaders.Add("X-Canamed-Professional-Id", CanamedApiFactory.ProfessionalAId.ToString());

        var cardRes = await doctorClient.GetAsync($"/api/v1/patients/{CanamedApiFactory.PatientAId}/vaccines");
        Assert.Equal(HttpStatusCode.OK, cardRes.StatusCode);
        var card = await cardRes.Content.ReadFromJsonAsync<PatientVaccineCardResponse>();
        Assert.NotNull(card);
        Assert.True(card.PendingReviewCount >= 1);

        var downloadRes = await doctorClient.GetAsync(
            $"/api/v1/patients/{CanamedApiFactory.PatientAId}/vaccines/attachments/{uploadedAttachment.Id}");
        Assert.Equal(HttpStatusCode.OK, downloadRes.StatusCode);

        var validateRes = await doctorClient.PostAsJsonAsync(
            $"/api/v1/patients/{CanamedApiFactory.PatientAId}/vaccines/doses/{createdDose.Id}/validate",
            new { validationNotes = "Comprovante legível e validado" });
        Assert.Equal(HttpStatusCode.OK, validateRes.StatusCode);
        var validatedDose = await validateRes.Content.ReadFromJsonAsync<PatientVaccineDoseDto>();
        Assert.NotNull(validatedDose);
        Assert.Equal("Validated", validatedDose.ValidationStatus.ToString());
        Assert.Equal("Dra. Camila", validatedDose.ValidatedByProfessionalName);

        // 5. Auditoria registra criação, anexo e validação
        var auditRes = await doctorClient.GetAsync($"/api/v1/patients/{CanamedApiFactory.PatientAId}/vaccines/audit");
        Assert.Equal(HttpStatusCode.OK, auditRes.StatusCode);
        var audits = await auditRes.Content.ReadFromJsonAsync<List<VaccineAuditEntryDto>>();
        Assert.NotNull(audits);
        Assert.Contains(audits, a => a.Action == "DoseCreatedByPatient");
        Assert.Contains(audits, a => a.Action == "AttachmentUploaded");
        Assert.Contains(audits, a => a.Action == "DoseValidated");

        // 6. PDF oficial do portal e do médico apresentam [VALIDADO]
        var pdfRes = await patientClient.GetAsync("/api/v1/portal/prenatal/card/pdf");
        Assert.Equal(HttpStatusCode.OK, pdfRes.StatusCode);
        var pdfBytes = await pdfRes.Content.ReadAsByteArrayAsync();
        var pdfText = Encoding.Latin1.GetString(pdfBytes);
        Assert.Contains("[VALIDADO]", pdfText);

        // 7. Isolamento multi-tenant: profissional da Clínica B não acessa paciente da Clínica A
        var clinicBClient = _factory.CreateClient();
        clinicBClient.DefaultRequestHeaders.Add("X-Canamed-User-Id", CanamedApiFactory.ProfessionalBId.ToString());
        clinicBClient.DefaultRequestHeaders.Add("X-Canamed-User-Name", "Dra. Outra Clínica");
        clinicBClient.DefaultRequestHeaders.Add("X-Canamed-Clinic-Id", CanamedApiFactory.ClinicBId.ToString());
        clinicBClient.DefaultRequestHeaders.Add("X-Canamed-Role", "profissional");
        clinicBClient.DefaultRequestHeaders.Add("X-Canamed-Professional-Id", CanamedApiFactory.ProfessionalBId.ToString());

        var crossTenantRes = await clinicBClient.GetAsync($"/api/v1/patients/{CanamedApiFactory.PatientAId}/vaccines");
        Assert.Equal(HttpStatusCode.NotFound, crossTenantRes.StatusCode);
    }
}
