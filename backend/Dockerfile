# syntax=docker/dockerfile:1

# =============================================================================
# Stage 1: Build, Publish & Generate Idempotent EF Core Migration Script
# =============================================================================
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy build configuration and project files first for layer caching
COPY global.json Directory.Build.props Canamed.sln ./
COPY backend/src/Canamed.Domain/Canamed.Domain.csproj backend/src/Canamed.Domain/
COPY backend/src/Canamed.Application/Canamed.Application.csproj backend/src/Canamed.Application/
COPY backend/src/Canamed.Infrastructure/Canamed.Infrastructure.csproj backend/src/Canamed.Infrastructure/
COPY backend/src/Canamed.Api/Canamed.Api.csproj backend/src/Canamed.Api/

RUN dotnet restore backend/src/Canamed.Api/Canamed.Api.csproj

# Copy backend source code
COPY backend/src/ backend/src/

# Publish release build
RUN dotnet publish backend/src/Canamed.Api/Canamed.Api.csproj \
    -c Release \
    -o /app/publish \
    --no-restore \
    /p:UseAppHost=false

# Generate idempotent SQL migration script so the e2-micro VPS never needs the .NET SDK
RUN dotnet tool install --global dotnet-ef --version 10.0.* || dotnet tool install --global dotnet-ef
ENV PATH="${PATH}:/root/.dotnet/tools"
ENV ConnectionStrings__Canamed="Host=localhost;Port=5432;Database=canamed;Username=canamed_app;Password=build_placeholder"
RUN dotnet ef migrations script \
    --idempotent \
    --project backend/src/Canamed.Infrastructure/Canamed.Infrastructure.csproj \
    --startup-project backend/src/Canamed.Api/Canamed.Api.csproj \
    --output /app/publish/migrations.sql

# =============================================================================
# Stage 2: Production Runtime Image (Lean, Non-Privileged, Tuned for e2-micro)
# =============================================================================
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

# Install curl for container healthcheck and tzdata for Brazil timezone consistency
USER root
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends curl ca-certificates tzdata \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app/storage /app/dataprotection-keys \
    && chown -R app:app /app

COPY --from=build --chown=app:app /app/publish ./

# Environment defaults tuned for e2-micro (1 GB RAM) and Production security
ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_URLS=http://+:8080 \
    DOTNET_RUNNING_IN_CONTAINER=true \
    DOTNET_CLI_TELEMETRY_OPTOUT=1 \
    DOTNET_gcServer=0 \
    DOTNET_GCHeapHardLimit=0x11800000 \
    Canamed__Storage__BasePath=/app/storage \
    Canamed__Security__KeyRingPath=/app/dataprotection-keys \
    TZ=America/Recife

# Switch to non-privileged user (UID 1654)
USER app

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8080/api/v1/health/live || exit 1

ENTRYPOINT ["dotnet", "Canamed.Api.dll"]
