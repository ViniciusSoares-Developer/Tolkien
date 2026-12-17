# syntax=docker/dockerfile:1

# Debian (glibc), não Alpine: o node-datachannel (baileys-voip) só tem
# binário pronto para glibc no linux-x64/arm64.
ARG NODE_VERSION=24

# ---------------------------------------------------------------------------
# Base
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION}-bookworm-slim AS base
WORKDIR /app
ENV TZ=UTC

# ---------------------------------------------------------------------------
# Dependências completas (inclui dev, necessárias para o build)
# ---------------------------------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# ---------------------------------------------------------------------------
# Build: compila o TypeScript e o frontend (Vite) para ./build
# ---------------------------------------------------------------------------
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN node ace build

# ---------------------------------------------------------------------------
# Dependências de produção
# ---------------------------------------------------------------------------
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

# ---------------------------------------------------------------------------
# Imagem final
# ---------------------------------------------------------------------------
FROM base AS production
ENV NODE_ENV=production \
  HOST=0.0.0.0 \
  PORT=3333 \
  LOG_LEVEL=info \
  WHATSAPP_MEDIA_PATH=storage/whatsapp \
  WHATSAPP_ENCRYPTION_KEY_FILE=/app/secrets/whatsapp_encryption_key \
  WHATSAPP_MESSAGE_ENCRYPTION_KEY_FILE=/app/secrets/whatsapp_message_encryption_key

# FFmpeg só é necessário para áudio/vídeo em ligações (baileys-voip).
# Para incluir: docker build --build-arg WITH_FFMPEG=true .
ARG WITH_FFMPEG=false
RUN if [ "$WITH_FFMPEG" = "true" ]; then \
  apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*; \
  fi

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/build ./

# Entrypoint
COPY --chown=node:node docker-entrypoint.sh ./docker-entrypoint.sh

# Volumes: mídias do WhatsApp e segredos gerados (chave de criptografia).
RUN mkdir -p storage/whatsapp tmp secrets \
  && chown -R node:node storage tmp secrets \
  && chmod 700 secrets
VOLUME ["/app/storage", "/app/secrets"]

USER node
EXPOSE 3333

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3333)+'/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]

CMD ["node", "bin/server.js"]
