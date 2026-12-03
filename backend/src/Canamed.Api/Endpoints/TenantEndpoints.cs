using Canamed.Api.Tenancy;
using Canamed.Application.Tenancy;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace Canamed.Api.Endpoints;

/// <summary>Resposta pública mínima do contexto da clínica resolvida pelo subdomínio (SPEC-0039/RN-002).</summary>
public sealed record TenantContextResponse(string Slug, string DisplayName);

/// <summary>Endpoint público de boot para verificação do subdomínio da clínica (SPEC-0039).</summary>
public static class TenantEndpoints
{
    public static RouteGroupBuilder MapTenantEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapGet("/public/tenant/context", GetTenantContext)
            .WithName("PublicGetTenantContext")
            .RequireRateLimiting(PublicPortalEndpoints.PublicRateLimitPolicy)
            .Produces<TenantContextResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .AllowAnonymous();

        return api;
    }

    private static async Task<IResult> GetTenantContext(
        HttpContext context,
        ITenantContextAccessor tenantAccessor,
        IOptions<TenancyOptions> options)
    {
        if (tenantAccessor.Current is not null)
        {
            return Results.Ok(new TenantContextResponse(
                tenantAccessor.Current.Slug,
                tenantAccessor.Current.DisplayName));
        }

        var parsed = SubdomainParser.ParseHost(context.Request.Host.Value, options.Value);
        var isMissing = parsed.Status == SubdomainParseStatus.MissingSubdomain;

        await TenantContextMiddleware.WriteProblemAsync(
            context,
            isMissing ? StatusCodes.Status400BadRequest : StatusCodes.Status404NotFound,
            isMissing ? "missing-subdomain" : "clinic-not-found",
            isMissing ? "Subdomínio da clínica obrigatório" : "Clínica não encontrada",
            isMissing
                ? "Acesse o CANAMED pelo endereço exclusivo da sua clínica (ex.: suaclinica.canamedsolutions.com)."
                : "Não encontramos uma clínica para este endereço. Confira o link recebido ou fale com a administração.")
            .ConfigureAwait(false);

        return Results.Empty;
    }
}
