FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /srv/dat
RUN apt-get -o Acquire::Retries=3 update && apt-get install -y --no-install-recommends \
    poppler-utils tesseract-ocr tesseract-ocr-eng fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

FROM base AS build
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run check && npm run build

FROM build AS dependencies
RUN npm prune --omit=dev --no-audit --no-fund && rm -rf .next/cache

FROM base AS runtime
RUN apt-get -o Acquire::Retries=3 update && apt-get install -y --no-install-recommends fonts-liberation2 tesseract-ocr-ind && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
COPY --from=dependencies /srv/dat/node_modules ./node_modules
COPY --from=dependencies /srv/dat/.next ./.next
COPY package.json next.config.mjs ./
COPY public/contoh-proposal.pdf ./public/contoh-proposal.pdf
COPY lib ./lib
COPY db ./db
COPY scripts/*.ts scripts/source.mjs ./scripts/
COPY deploy/*.ts ./deploy/
COPY deploy/server/*.ts deploy/server/grants.sql deploy/server/demo-themes.sql ./deploy/server/
USER node
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3200"]
