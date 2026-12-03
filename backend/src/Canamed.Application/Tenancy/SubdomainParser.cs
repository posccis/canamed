using System.Net;
using Canamed.Domain.Clinics;

namespace Canamed.Application.Tenancy;

/// <summary>Opções de resolução de ambiente por subdomínio (SPEC-0039).</summary>
public sealed class TenancyOptions
{
    public const string SectionName = "Canamed:Tenancy";

    /// <summary>Domínio base de produção (ex.: canamedsolutions.com).</summary>
    public string BaseDomain { get; set; } = "canamedsolutions.com";

    /// <summary>Permite subdomínios locais (&lt;slug&gt;.localhost) para desenvolvimento e túnel IAP.</summary>
    public bool AllowLocalhostSubdomains { get; set; } = true;

    /// <summary>Exige subdomínio válido nas rotas /api/v1/* (exceto health).</summary>
    public bool EnforceApiSubdomain { get; set; } = true;
}

/// <summary>Resultado da análise do cabeçalho Host para identificação do tenant.</summary>
public enum SubdomainParseStatus
{
    Valid = 0,
    MissingSubdomain = 1,
    InvalidSubdomain = 2,
}

public sealed record SubdomainParseResult(
    SubdomainParseStatus Status,
    string? Slug,
    string NormalizedHost)
{
    public bool IsValid => Status == SubdomainParseStatus.Valid && !string.IsNullOrEmpty(Slug);
}

/// <summary>
/// Extrai e valida o slug da clínica a partir do Host HTTP e valida origens CORS/CSRF
/// compatíveis com subdomínios por clínica (SPEC-0039 / RN-001..RN-005).
/// </summary>
public static class SubdomainParser
{
    private static readonly HashSet<string> ReservedSlugs = new(StringComparer.OrdinalIgnoreCase)
    {
        "www", "api", "admin", "static", "app", "medico", "portal", "sala",
        "auth", "sso", "dpo", "status", "cdn", "assets", "mail", "dev", "staging", "test",
    };

    public static SubdomainParseResult ParseHost(string? rawHost, TenancyOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        var host = StripPort(rawHost);

        if (string.IsNullOrWhiteSpace(host))
        {
            return new SubdomainParseResult(SubdomainParseStatus.MissingSubdomain, null, string.Empty);
        }

        if (IPAddress.TryParse(host, out _))
        {
            return new SubdomainParseResult(SubdomainParseStatus.MissingSubdomain, null, host);
        }

        if (string.Equals(host, "localhost", StringComparison.OrdinalIgnoreCase))
        {
            return new SubdomainParseResult(SubdomainParseStatus.MissingSubdomain, null, host);
        }

        var baseDomain = options.BaseDomain.Trim().Trim('.').ToLowerInvariant();

        if (!string.IsNullOrEmpty(baseDomain) && string.Equals(host, baseDomain, StringComparison.OrdinalIgnoreCase))
        {
            return new SubdomainParseResult(SubdomainParseStatus.MissingSubdomain, null, host);
        }

        if (options.AllowLocalhostSubdomains && host.EndsWith(".localhost", StringComparison.OrdinalIgnoreCase))
        {
            var label = host[..^".localhost".Length];
            return ValidateSingleLabel(label, host);
        }

        if (!string.IsNullOrEmpty(baseDomain))
        {
            var suffix = "." + baseDomain;
            if (host.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
            {
                var label = host[..^suffix.Length];
                return ValidateSingleLabel(label, host);
            }
        }

        return new SubdomainParseResult(SubdomainParseStatus.MissingSubdomain, null, host);
    }

    public static bool IsOriginAllowed(
        string? origin,
        IReadOnlyCollection<string> explicitAllowedOrigins,
        TenancyOptions options)
    {
        ArgumentNullException.ThrowIfNull(explicitAllowedOrigins);
        ArgumentNullException.ThrowIfNull(options);

        if (string.IsNullOrWhiteSpace(origin))
        {
            return false;
        }

        if (explicitAllowedOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase))
        {
            return true;
        }

        if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri))
        {
            return false;
        }

        var parsed = ParseHost(uri.Host, options);
        if (!parsed.IsValid)
        {
            return false;
        }

        if (uri.Host.EndsWith(".localhost", StringComparison.OrdinalIgnoreCase))
        {
            return options.AllowLocalhostSubdomains
                && (string.Equals(uri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase)
                    || string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase));
        }

        // Em produção (<slug>.canamedsolutions.com), exige HTTPS.
        return string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase);
    }

    private static SubdomainParseResult ValidateSingleLabel(string label, string normalizedHost)
    {
        if (string.IsNullOrWhiteSpace(label) || label.Contains('.', StringComparison.Ordinal))
        {
            return new SubdomainParseResult(SubdomainParseStatus.InvalidSubdomain, null, normalizedHost);
        }

        if (string.Equals(label, "www", StringComparison.OrdinalIgnoreCase))
        {
            return new SubdomainParseResult(SubdomainParseStatus.MissingSubdomain, null, normalizedHost);
        }

        if (ReservedSlugs.Contains(label))
        {
            return new SubdomainParseResult(SubdomainParseStatus.InvalidSubdomain, null, normalizedHost);
        }

        if (!IsValidSlug(label))
        {
            return new SubdomainParseResult(SubdomainParseStatus.InvalidSubdomain, null, normalizedHost);
        }

        return new SubdomainParseResult(SubdomainParseStatus.Valid, label, normalizedHost);
    }

    private static bool IsValidSlug(string slug)
    {
        if (slug.Length < Clinic.MinSlugLength || slug.Length > Clinic.MaxSlugLength)
        {
            return false;
        }

        if (slug[0] == '-' || slug[^1] == '-')
        {
            return false;
        }

        foreach (var ch in slug)
        {
            var isLowerAscii = ch is >= 'a' and <= 'z';
            var isDigit = ch is >= '0' and <= '9';
            if (!isLowerAscii && !isDigit && ch != '-')
            {
                return false;
            }
        }

        return true;
    }

    private static string StripPort(string? rawHost)
    {
        if (string.IsNullOrWhiteSpace(rawHost))
        {
            return string.Empty;
        }

        var trimmed = rawHost.Trim().ToLowerInvariant();

        // IPv6 entre colchetes: [::1]:8080
        if (trimmed.StartsWith('['))
        {
            var closingBracket = trimmed.IndexOf(']');
            return closingBracket > 1 ? trimmed[1..closingBracket] : trimmed;
        }

        var colonIndex = trimmed.IndexOf(':');
        return colonIndex > 0 ? trimmed[..colonIndex] : trimmed;
    }
}
