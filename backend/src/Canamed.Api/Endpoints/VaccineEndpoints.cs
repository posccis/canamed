using Canamed.Api.Authorization;
using Canamed.Application.Identity;
using Canamed.Application.MedicalRecords;
using Canamed.Application.MedicalRecords.Services;
using Canamed.Domain.MedicalRecords;

namespace Canamed.Api.Endpoints;

public static class VaccineEndpoints
{
    private const string PatientTokenHeader = "X-Patient-Token";

    public static RouteGroupBuilder MapVaccineEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        // --- CATÁLOGO NACIONAL DE VACINAS ---
        var catalogGroup = api.MapGroup("/vaccines");

        catalogGroup.MapGet("/catalog", async (
                VaccineService service,
                VaccineCategory? category,
                int? gestationalWeek,
                bool includeInactive = false,
                CancellationToken cancellationToken = default) =>
            {
                var result = await service.ListCatalogAsync(category, gestationalWeek, includeInactive, cancellationToken);
                return Results.Ok(result);
            })
            .WithName("ListVaccineCatalog")
            .Produces<IReadOnlyList<VaccineCatalogItemDto>>(StatusCodes.Status200OK)
            .AllowAnonymous();

        catalogGroup.MapGet("/catalog/{code}", async (
                VaccineService service,
                string code,
                CancellationToken cancellationToken) =>
            {
                var item = await service.GetCatalogByCodeAsync(code, cancellationToken);
                return item is null ? Results.NotFound() : Results.Ok(item);
            })
            .WithName("GetVaccineCatalogByCode")
            .Produces<VaccineCatalogItemDto>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound)
            .AllowAnonymous();

        catalogGroup.MapGet("/recommendations", async (
                VaccineService service,
                int? gestationalWeek,
                CancellationToken cancellationToken) =>
            {
                var result = await service.ListActiveRecommendationsAsync(gestationalWeek, cancellationToken);
                return Results.Ok(result);
            })
            .WithName("ListVaccineRecommendations")
            .Produces<IReadOnlyList<VaccineCatalogItemDto>>(StatusCodes.Status200OK)
            .AllowAnonymous();

        // --- PORTAL DA PACIENTE (Autenticado via X-Patient-Token) ---
        var portalGroup = api.MapGroup("/portal/vaccines");

        portalGroup.MapGet(string.Empty, async (
                VaccineService service,
                HttpRequest request,
                CancellationToken cancellationToken) =>
            {
                var token = request.Headers[PatientTokenHeader].ToString();
                try
                {
                    var card = await service.GetPatientCardForPortalAsync(token, cancellationToken);
                    return Results.Ok(card);
                }
                catch (UnauthorizedAccessException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status401Unauthorized);
                }
            })
            .WithName("PortalGetVaccinationCard")
            .Produces<PatientVaccineCardResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .AllowAnonymous();

        portalGroup.MapPost("/doses", async (
                VaccineService service,
                HttpRequest request,
                RegisterPatientVaccineDoseRequest body,
                CancellationToken cancellationToken) =>
            {
                var token = request.Headers[PatientTokenHeader].ToString();
                try
                {
                    var dose = await service.RegisterDoseByPatientAsync(token, body, cancellationToken);
                    return Results.Created($"/api/v1/portal/vaccines/doses/{dose.Id}", dose);
                }
                catch (UnauthorizedAccessException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status401Unauthorized);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
                catch (ArgumentException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("PortalRegisterVaccineDose")
            .Produces<PatientVaccineDoseDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .AllowAnonymous();

        portalGroup.MapPut("/doses/{doseId:guid}", async (
                VaccineService service,
                HttpRequest request,
                Guid doseId,
                UpdatePatientVaccineDoseRequest body,
                CancellationToken cancellationToken) =>
            {
                var token = request.Headers[PatientTokenHeader].ToString();
                try
                {
                    var dose = await service.UpdateDoseByPatientAsync(token, doseId, body, cancellationToken);
                    return Results.Ok(dose);
                }
                catch (UnauthorizedAccessException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status401Unauthorized);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
                catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("PortalUpdateVaccineDose")
            .Produces<PatientVaccineDoseDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .AllowAnonymous();

        portalGroup.MapPost("/doses/{doseId:guid}/attachments", async (
                VaccineService service,
                HttpRequest request,
                Guid doseId,
                CancellationToken cancellationToken) =>
            {
                var token = request.Headers[PatientTokenHeader].ToString();
                if (!request.HasFormContentType)
                {
                    return Results.Problem(title: "Requisição deve ser multipart/form-data.", statusCode: StatusCodes.Status400BadRequest);
                }

                var form = await request.ReadFormAsync(cancellationToken);
                var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
                if (file is null || file.Length == 0)
                {
                    return Results.Problem(title: "Nenhum arquivo enviado.", statusCode: StatusCodes.Status400BadRequest);
                }

                try
                {
                    await using var stream = file.OpenReadStream();
                    var attachment = await service.UploadAttachmentByPatientAsync(
                        token, doseId, stream, file.FileName, file.ContentType, file.Length, cancellationToken);
                    return Results.Created($"/api/v1/portal/vaccines/attachments/{attachment.Id}", attachment);
                }
                catch (UnauthorizedAccessException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status401Unauthorized);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
                catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("PortalUploadVaccineAttachment")
            .Produces<VaccineAttachmentDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .AllowAnonymous()
            .DisableAntiforgery();

        portalGroup.MapGet("/attachments/{attachmentId:guid}", async (
                VaccineService service,
                HttpRequest request,
                Guid attachmentId,
                CancellationToken cancellationToken) =>
            {
                var token = request.Headers[PatientTokenHeader].ToString();
                try
                {
                    var result = await service.DownloadAttachmentForPatientAsync(token, attachmentId, cancellationToken);
                    return Results.File(result.Content, result.ContentType, result.FileName);
                }
                catch (UnauthorizedAccessException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status401Unauthorized);
                }
                catch (Exception ex) when (ex is KeyNotFoundException or FileNotFoundException)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
            })
            .WithName("PortalDownloadVaccineAttachment")
            .Produces(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .AllowAnonymous();

        // --- VISÃO MÉDICA / CLÍNICA (Autenticação Staff + RBAC) ---
        var doctorGroup = api.MapGroup("/patients/{patientId:guid}/vaccines");

        doctorGroup.MapGet(string.Empty, async (
                VaccineService service,
                Guid patientId,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var card = await service.GetPatientCardForDoctorAsync(patientId, cancellationToken);
                    return Results.Ok(card);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
            })
            .WithName("DoctorGetPatientVaccinationCard")
            .Produces<PatientVaccineCardResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .RequirePermissions(Permissions.RecordsRead);

        doctorGroup.MapPost("/doses", async (
                VaccineService service,
                Guid patientId,
                RegisterProfessionalVaccineDoseRequest body,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var dose = await service.RegisterDoseByProfessionalAsync(patientId, body, cancellationToken);
                    return Results.Created($"/api/v1/patients/{patientId}/vaccines/doses/{dose.Id}", dose);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
                catch (ArgumentException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("DoctorRegisterVaccineDose")
            .Produces<PatientVaccineDoseDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .RequirePermissions(Permissions.RecordsUpdate);

        doctorGroup.MapPut("/doses/{doseId:guid}", async (
                VaccineService service,
                Guid patientId,
                Guid doseId,
                UpdateProfessionalVaccineDoseRequest body,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var dose = await service.UpdateDoseByProfessionalAsync(patientId, doseId, body, cancellationToken);
                    return Results.Ok(dose);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
                catch (ArgumentException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("DoctorUpdateVaccineDose")
            .Produces<PatientVaccineDoseDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .RequirePermissions(Permissions.RecordsUpdate);

        doctorGroup.MapPost("/doses/{doseId:guid}/validate", async (
                VaccineService service,
                Guid patientId,
                Guid doseId,
                ValidateVaccineDoseRequest? body,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var dose = await service.ValidateDoseAsync(patientId, doseId, body ?? new ValidateVaccineDoseRequest(null), cancellationToken);
                    return Results.Ok(dose);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
            })
            .WithName("DoctorValidateVaccineDose")
            .Produces<PatientVaccineDoseDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .RequirePermissions(Permissions.RecordsUpdate);

        doctorGroup.MapPost("/doses/{doseId:guid}/request-correction", async (
                VaccineService service,
                Guid patientId,
                Guid doseId,
                RequestVaccineCorrectionRequest body,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var dose = await service.RequestCorrectionAsync(patientId, doseId, body, cancellationToken);
                    return Results.Ok(dose);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
                catch (ArgumentException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("DoctorRequestVaccineCorrection")
            .Produces<PatientVaccineDoseDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .RequirePermissions(Permissions.RecordsUpdate);

        doctorGroup.MapPost("/{vaccineCode}/not-applicable", async (
                VaccineService service,
                Guid patientId,
                string vaccineCode,
                MarkVaccineNotApplicableRequest body,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var item = await service.MarkNotApplicableAsync(patientId, vaccineCode, body, cancellationToken);
                    return Results.Ok(item);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
                catch (ArgumentException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("DoctorMarkVaccineNotApplicable")
            .Produces<PatientVaccineCardItemDto>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .RequirePermissions(Permissions.RecordsUpdate);

        doctorGroup.MapPost("/doses/{doseId:guid}/attachments", async (
                VaccineService service,
                Guid patientId,
                Guid doseId,
                HttpRequest request,
                CancellationToken cancellationToken) =>
            {
                if (!request.HasFormContentType)
                {
                    return Results.Problem(title: "Requisição deve ser multipart/form-data.", statusCode: StatusCodes.Status400BadRequest);
                }

                var form = await request.ReadFormAsync(cancellationToken);
                var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
                if (file is null || file.Length == 0)
                {
                    return Results.Problem(title: "Nenhum arquivo enviado.", statusCode: StatusCodes.Status400BadRequest);
                }

                try
                {
                    await using var stream = file.OpenReadStream();
                    var attachment = await service.UploadAttachmentByProfessionalAsync(
                        patientId, doseId, stream, file.FileName, file.ContentType, file.Length, cancellationToken);
                    return Results.Created($"/api/v1/patients/{patientId}/vaccines/attachments/{attachment.Id}", attachment);
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
                catch (ArgumentException ex)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status400BadRequest);
                }
            })
            .WithName("DoctorUploadVaccineAttachment")
            .Produces<VaccineAttachmentDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .RequirePermissions(Permissions.RecordsUpdate)
            .DisableAntiforgery();

        doctorGroup.MapGet("/attachments/{attachmentId:guid}", async (
                VaccineService service,
                Guid patientId,
                Guid attachmentId,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var result = await service.DownloadAttachmentForDoctorAsync(patientId, attachmentId, cancellationToken);
                    return Results.File(result.Content, result.ContentType, result.FileName);
                }
                catch (Exception ex) when (ex is KeyNotFoundException or FileNotFoundException)
                {
                    return Results.Problem(title: ex.Message, statusCode: StatusCodes.Status404NotFound);
                }
            })
            .WithName("DoctorDownloadVaccineAttachment")
            .Produces(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .RequirePermissions(Permissions.RecordsRead);

        doctorGroup.MapGet("/audit", async (
                VaccineService service,
                Guid patientId,
                CancellationToken cancellationToken) =>
            {
                var history = await service.ListAuditHistoryAsync(patientId, cancellationToken);
                return Results.Ok(history);
            })
            .WithName("DoctorListVaccineAudit")
            .Produces<IReadOnlyList<VaccineAuditEntryDto>>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .RequirePermissions(Permissions.RecordsRead);

        return api;
    }
}
