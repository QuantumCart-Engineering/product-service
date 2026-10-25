FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY tsconfig.json ./

COPY src ./src

COPY migrations ./migrations

RUN npm run build


FROM node:22-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./

RUN npm ci --omit=dev \
    && npm cache clean --force

COPY --from=builder /app/dist ./dist

COPY --from=builder /app/migrations ./migrations

# Create the upload directory (owned by the unprivileged node user) before
# the image is built, so the named volume mounted at this path inherits the
# correct ownership when it is first initialised.
RUN mkdir -p /app/uploads \
    && chown -R node:node /app/uploads

# Run the application as the non-root node user
USER node

EXPOSE 8002

HEALTHCHECK --interval=30s \
    --timeout=5s \
    --start-period=10s \
    --retries=3 \
    CMD node -e "require('http').get('http://127.0.0.1:8002/health', res => process.exit(res.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "dist/server.js"]