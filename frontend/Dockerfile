# syntax=docker/dockerfile:1

# =============================================================================
# Stage 1: Build React 19 + TypeScript + Vite SPA
# =============================================================================
FROM node:22-alpine AS build
WORKDIR /src

# Copy monorepo root package.json (referenced by frontend file:.. dependency)
COPY package.json package-lock.json* ./
COPY frontend/package.json frontend/package-lock.json* ./frontend/

WORKDIR /src/frontend
RUN npm ci --no-audit --no-fund

# Copy frontend source and build static bundle
COPY frontend/ ./

# Same-origin relative API path routed by Nginx reverse proxy
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build

# =============================================================================
# Stage 2: Nginx Reverse Proxy + Static SPA Server (Tuned for e2-micro)
# =============================================================================
FROM nginx:1.27-alpine AS runtime

# Remove default nginx configs
RUN rm -rf /etc/nginx/conf.d/default.conf /usr/share/nginx/html/*

# Copy hardened Nginx configuration
COPY deploy/nginx/nginx.conf /etc/nginx/nginx.conf
COPY deploy/nginx/conf.d/default.conf /etc/nginx/conf.d/default.conf

# Copy compiled static SPA assets
COPY --from=build /src/frontend/dist /usr/share/nginx/html

# Prepare ACME challenge directory and runtime permissions
RUN mkdir -p /var/www/certbot /etc/nginx/certs \
    && chown -R nginx:nginx /usr/share/nginx/html /var/www/certbot /var/cache/nginx /var/log/nginx

EXPOSE 80 443

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:80/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
