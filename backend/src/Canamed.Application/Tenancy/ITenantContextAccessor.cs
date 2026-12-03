namespace Canamed.Application.Tenancy;

/// <summary>Identidade pública mínima da clínica resolvida a partir do subdomínio da requisição.</summary>
public sealed record ResolvedTenant(Guid ClinicId, string Slug, string DisplayName);

/// <summary>Disponibiliza o tenant resolvido pelo subdomínio para a camada Application (SPEC-0039).</summary>
public interface ITenantContextAccessor
{
    ResolvedTenant? Current { get; }
}

/// <summary>Implementação scoped preenchida pelo middleware de subdomínio na camada Api.</summary>
public sealed class TenantContextAccessor : ITenantContextAccessor
{
    public ResolvedTenant? Current { get; set; }
}
