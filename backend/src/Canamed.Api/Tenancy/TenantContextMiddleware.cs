using Canamed.Api.Errors;
using Canamed.Application.Tenancy;
using Canamed.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Canamed.Api.Tenancy;

/// <summary>
/// Resolve a clínica ativa a partir do subdomínio do cabeçalho Host e aplica o isolamento
/// de entrada nas rotas <c>/api/v1/*</c> (SPEC-0039 / RN-001..RN-004).
/// </summary>
public sealed class TenantContextMiddleware(RequestDelegate next)
{
    public const string TenantItemKey = "Canamed.ResolvedTenant";

    public async Task InvokeAsync(
        HttpContext context,
        CanamedDbContext dbContext,
        TenantContextAccessor tenantAccessor,
        IOptions<TenancyOptions> options,
        ILogger<TenantContextMiddleware> logger)
    {
        ArgumentNullException.ThrowIfNull(context);

        var path = context.Request.Path;

        if (!path.StartsWithSegments("/api", StringComparison.OrdinalIgnoreCase)
            || path.StartsWithSegments("/api/v1/health", StringComparison.OrdinalIgnoreCase)
            || path.StartsWithSegments("/api/v1/openapi.json", StringComparison.OrdinalIgnoreCase))
        {
            await next(context).ConfigureAwait(false);
            return;
        }

        var tenancyOptions = options.Value;
        var parsed = SubdomainParser.ParseHost(context.Request.Host.Value, tenancyOptions);

        if (parsed.IsValid && parsed.Slug is not null)
        {
            var clinic = await dbContext.Clinics
                .AsNoTracking()
                .Where(c => c.Slug == parsed.Slug)
                .Select(c => new { c.Id, c.Slug, c.PublicName, c.Name })
                .FirstOrDefaultAsync(context.RequestAborted)
                .ConfigureAwait(false);

            if (clinic is null)
            {
                logger.LogInformation("Subdomínio sem clínica ativa correspondente: {TenantSlug}", parsed.Slug);
                await WriteProblemAsync(
                    context,
                    StatusCodes.Status404NotFound,
                    "clinic-not-found",
                    "Clínica não encontrada",
                    "Não encontramos uma clínica para este endereço. Confira o link recebido ou fale com a administração.")
                    .ConfigureAwait(false);
                return;
            }

            var displayName = string.IsNullOrWhiteSpace(clinic.PublicName) ? clinic.Name : clinic.PublicName;
            var resolved = new ResolvedTenant(clinic.Id, clinic.Slug, displayName);
            tenantAccessor.Current = resolved;
            context.Items[TenantItemKey] = resolved;

            await next(context).ConfigureAwait(false);
            return;
        }

        // O endpoint /api/v1/public/tenant/context trata explicitamente os erros para retornar ao SPA.
        if (path.Equals("/api/v1/public/tenant/context", StringComparison.OrdinalIgnoreCase))
        {
            await next(context).ConfigureAwait(false);
            return;
        }

        if (tenancyOptions.EnforceApiSubdomain)
        {
            var isMissing = parsed.Status == SubdomainParseStatus.MissingSubdomain;
            await WriteProblemAsync(
                context,
                isMissing ? StatusCodes.Status400BadRequest : StatusCodes.Status404NotFound,
                isMissing ? "missing-subdomain" : "clinic-not-found",
                isMissing ? "Subdomínio da clínica obrigatório" : "Clínica não encontrada",
                isMissing
                    ? "Acesse o CANAMED pelo endereço exclusivo da sua clínica (ex.: suaclinica.canamedsolutions.com)."
                    : "Não encontramos uma clínica para este endereço.")
                .ConfigureAwait(false);
            return;
        }

        await next(context).ConfigureAwait(false);
    }

    public static Task WriteProblemAsync(
        HttpContext context,
        int statusCode,
        string problemSlug,
        string title,
        string detail)
    {
        var problem = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail,
            Type = ProblemTypeUri.From(problemSlug),
        };
        problem.Extensions.TryAdd("traceId", context.TraceIdentifier);

        context.Response.StatusCode = statusCode;
        context.Response.ContentType = "application/problem+json";

        return context.Response.WriteAsJsonAsync(problem, context.RequestAborted);
    }
}
