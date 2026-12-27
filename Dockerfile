# ==============================================================================
# Production Dockerfile for Google Cloud Run (React / Vite + Express Full-Stack)
# Multi-stage build with non-root security, minimal image size, and health probes
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: Builder (Compiles React/Vite frontend assets)
# ------------------------------------------------------------------------------
FROM node:22-alpine AS builder

WORKDIR /app

# Leverage Docker layer caching for dependencies
COPY package*.json ./
RUN npm ci

# Copy source and compile production static bundle
COPY . .
RUN npm run build

# ------------------------------------------------------------------------------
# Stage 2: Runner (Lightweight production image for Cloud Run)
# ------------------------------------------------------------------------------
FROM node:22-alpine AS runner

WORKDIR /app

# Standard Cloud Run production environment variables
ENV NODE_ENV=production
ENV PORT=8080
ENV STATE_DIR=/tmp/aetherflash-state

# Install only production runtime dependencies
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled frontend build artifacts from builder stage
COPY --from=builder --chown=node:node /app/dist ./dist

# Copy server entrypoint, Firebase configs, and policy/contract sources verified by /api/security/audit-deployment
COPY --from=builder --chown=node:node /app/server.ts ./server.ts
COPY --from=builder --chown=node:node /app/firebase-applet-config.json ./firebase-applet-config.json
COPY --from=builder --chown=node:node /app/firebase-blueprint.json ./firebase-blueprint.json
COPY --from=builder --chown=node:node /app/firestore.rules ./firestore.rules
COPY --from=builder --chown=node:node /app/Dockerfile ./Dockerfile
COPY --from=builder --chown=node:node /app/functions/src/index.ts ./functions/src/index.ts
COPY --from=builder --chown=node:node /app/src/components/SmartContractDeployerModal.tsx ./src/components/SmartContractDeployerModal.tsx
COPY --from=builder --chown=node:node /app/src/components/AuthModal.tsx ./src/components/AuthModal.tsx
COPY --from=builder --chown=node:node /app/contracts ./contracts
COPY --from=builder --chown=node:node /app/.env.example ./.env.example

# Pre-create writable transient state directory for non-root node user
RUN mkdir -p /tmp/aetherflash-state && chown -R node:node /tmp/aetherflash-state

# Enforce non-root execution for compliance and container security
USER node

# Expose Cloud Run default target port
EXPOSE 8080

# Health check probe using native Busybox wget over IPv4 loopback
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:${PORT:-8080}/api/health || exit 1

# Launch the full-stack production server with Node 22 native type-stripping
CMD ["node", "--experimental-strip-types", "server.ts"]
