using Canamed.Application.Tenancy;
using Xunit;

namespace Canamed.UnitTests.Tenancy;

public sealed class SubdomainParserTests
{
    private static readonly TenancyOptions DefaultOptions = new()
    {
        BaseDomain = "canamedsolutions.com",
        AllowLocalhostSubdomains = true,
        EnforceApiSubdomain = true,
    };

    [Theory]
    [InlineData("clinica-piloto.canamedsolutions.com", "clinica-piloto")]
    [InlineData("CLINICA-PILOTO.CANAMEDSOLUTIONS.COM:443", "clinica-piloto")]
    [InlineData("clinica-piloto.localhost:8088", "clinica-piloto")]
    [InlineData("clinica-piloto.localhost:5173", "clinica-piloto")]
    [InlineData("abc.localhost", "abc")]
    public void ParseHost_ValidSubdomain_ReturnsValidSlug(string host, string expectedSlug)
    {
        var result = SubdomainParser.ParseHost(host, DefaultOptions);

        Assert.True(result.IsValid);
        Assert.Equal(SubdomainParseStatus.Valid, result.Status);
        Assert.Equal(expectedSlug, result.Slug);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("localhost")]
    [InlineData("localhost:8088")]
    [InlineData("127.0.0.1")]
    [InlineData("127.0.0.1:8080")]
    [InlineData("34.66.49.106")]
    [InlineData("[::1]:8080")]
    [InlineData("canamedsolutions.com")]
    [InlineData("www.canamedsolutions.com")]
    [InlineData("www.localhost:8088")]
    public void ParseHost_NoSubdomainOrRootOrIp_ReturnsMissingSubdomain(string? host)
    {
        var result = SubdomainParser.ParseHost(host, DefaultOptions);

        Assert.False(result.IsValid);
        Assert.Equal(SubdomainParseStatus.MissingSubdomain, result.Status);
        Assert.Null(result.Slug);
    }

    [Theory]
    [InlineData("api.canamedsolutions.com")]
    [InlineData("admin.canamedsolutions.com")]
    [InlineData("app.canamedsolutions.com")]
    [InlineData("medico.canamedsolutions.com")]
    [InlineData("a.b.canamedsolutions.com")]
    [InlineData("ab.canamedsolutions.com")]
    [InlineData("-clinica.canamedsolutions.com")]
    [InlineData("clinica-.canamedsolutions.com")]
    [InlineData("clinica_1.canamedsolutions.com")]
    public void ParseHost_ReservedOrMalformedSubdomain_ReturnsInvalidSubdomain(string host)
    {
        var result = SubdomainParser.ParseHost(host, DefaultOptions);

        Assert.False(result.IsValid);
        Assert.Equal(SubdomainParseStatus.InvalidSubdomain, result.Status);
    }

    [Fact]
    public void ParseHost_LocalhostSubdomainWhenDisabled_ReturnsMissingSubdomain()
    {
        var prodOnly = new TenancyOptions
        {
            BaseDomain = "canamedsolutions.com",
            AllowLocalhostSubdomains = false,
        };

        var result = SubdomainParser.ParseHost("clinica-piloto.localhost:8088", prodOnly);

        Assert.False(result.IsValid);
        Assert.Equal(SubdomainParseStatus.MissingSubdomain, result.Status);
    }

    [Theory]
    [InlineData("https://clinica-piloto.canamedsolutions.com", true)]
    [InlineData("http://clinica-piloto.canamedsolutions.com", false)]
    [InlineData("http://clinica-piloto.localhost:8088", true)]
    [InlineData("http://clinica-piloto.localhost:5173", true)]
    [InlineData("https://canamedsolutions.com", false)]
    [InlineData("https://evil.com", false)]
    [InlineData("*", false)]
    public void IsOriginAllowed_ValidatesSubdomainsAndSchemes(string origin, bool expected)
    {
        var allowed = SubdomainParser.IsOriginAllowed(
            origin,
            ["http://localhost:5173"],
            DefaultOptions);

        Assert.Equal(expected, allowed);
    }
}
