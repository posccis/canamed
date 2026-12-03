using Canamed.Application.Abstractions;
using Canamed.Application.Auditing;
using Canamed.Application.Errors;
using Canamed.Application.Identity;
using Canamed.Domain.Auditing;
using Canamed.Domain.Clinics;
using Canamed.Domain.Identity;
using Canamed.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Canamed.Infrastructure.Bootstrap;

/// <summary>
/// Comando CLI administrativo idempotente para provisionamento seguro da primeira clínica piloto
/// e do gestor inicial em produção (SPEC-0039 / RN-007). Nunca gera dados fictícios nem aceita
/// senha em argumento de linha de comando.
/// </summary>
public static class ClinicBootstrapRunner
{
    public static async Task<int> RunAsync(
        IServiceProvider services,
        IConfiguration configuration,
        ILogger logger,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);
        ArgumentNullException.ThrowIfNull(logger);

        var clinicName = configuration["CANAMED_BOOTSTRAP_CLINIC_NAME"]?.Trim();
        var clinicSlug = configuration["CANAMED_BOOTSTRAP_CLINIC_SLUG"]?.Trim().ToLowerInvariant();
        var publicName = configuration["CANAMED_BOOTSTRAP_CLINIC_PUBLIC_NAME"]?.Trim();
        var adminName = configuration["CANAMED_BOOTSTRAP_ADMIN_NAME"]?.Trim();
        var adminEmail = configuration["CANAMED_BOOTSTRAP_ADMIN_EMAIL"]?.Trim();
        var adminPassword = configuration["CANAMED_BOOTSTRAP_ADMIN_PASSWORD"];

        if (string.IsNullOrWhiteSpace(clinicName)
            || string.IsNullOrWhiteSpace(clinicSlug)
            || string.IsNullOrWhiteSpace(adminName)
            || string.IsNullOrWhiteSpace(adminEmail)
            || string.IsNullOrEmpty(adminPassword))
        {
            logger.LogError(
                "Variáveis obrigatórias ausentes para bootstrap: CANAMED_BOOTSTRAP_CLINIC_NAME, "
                + "CANAMED_BOOTSTRAP_CLINIC_SLUG, CANAMED_BOOTSTRAP_ADMIN_NAME, "
                + "CANAMED_BOOTSTRAP_ADMIN_EMAIL e CANAMED_BOOTSTRAP_ADMIN_PASSWORD.");
            return 1;
        }

        if (!User.IsValidEmail(adminEmail))
        {
            logger.LogError("E-mail do gestor inicial inválido.");
            return 1;
        }

        var normalizedEmail = User.NormalizeEmail(adminEmail);
        try
        {
            PasswordPolicy.Validate(adminPassword, normalizedEmail, adminName);
        }
        catch (CanamedException ex)
        {
            logger.LogError("Senha inicial não atende à política de segurança: {Violation}", ex.Detail);
            return 1;
        }

        using var scope = services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<CanamedDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var timeProvider = scope.ServiceProvider.GetRequiredService<TimeProvider>();
        var now = timeProvider.GetUtcNow();

        var clinic = await dbContext.Clinics
            .FirstOrDefaultAsync(c => c.Slug == clinicSlug, cancellationToken)
            .ConfigureAwait(false);

        if (clinic is null)
        {
            clinic = Clinic.Create(clinicName, now, slug: clinicSlug, publicName: publicName);
            dbContext.Clinics.Add(clinic);
            logger.LogInformation("Clínica piloto criada com slug {ClinicSlug} ({ClinicId}).", clinic.Slug, clinic.Id);
        }
        else
        {
            logger.LogInformation("Clínica com slug {ClinicSlug} já existe ({ClinicId}).", clinic.Slug, clinic.Id);
        }

        var user = await dbContext.Users
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, cancellationToken)
            .ConfigureAwait(false);

        if (user is null)
        {
            var passwordHash = hasher.Hash(adminPassword);
            user = User.Create(adminName, normalizedEmail, passwordHash, now);
            dbContext.Users.Add(user);
            logger.LogInformation("Usuário gestor inicial criado ({UserId}).", user.Id);
        }
        else
        {
            logger.LogInformation("Usuário gestor {UserId} já existe; preservando credenciais.", user.Id);
        }

        var membershipExists = await dbContext.ClinicMemberships
            .AnyAsync(m => m.UserId == user.Id && m.ClinicId == clinic.Id, cancellationToken)
            .ConfigureAwait(false);

        if (!membershipExists)
        {
            // Papel Manager (gestor) com MFA obrigatório conforme SPEC-0034 e SPEC-0039/RN-007.
            dbContext.ClinicMemberships.Add(ClinicMembership.Create(
                user.Id,
                clinic.Id,
                Roles.Manager,
                professionalId: null,
                now));
        }

        dbContext.AuditEvents.Add(AuditEvent.Record(
            clinic.Id,
            "bootstrap-cli",
            "Bootstrap CLI",
            "clinic-bootstrapped",
            "clinics",
            clinic.Id.ToString(),
            now,
            $"{{\"slug\":\"{clinic.Slug}\",\"managerUserId\":\"{user.Id}\"}}"));

        await dbContext.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        logger.LogInformation("Bootstrap concluído com sucesso para {ClinicSlug}.", clinic.Slug);
        return 0;
    }
}
