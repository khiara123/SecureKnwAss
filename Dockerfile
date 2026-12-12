FROM node:20-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY tsconfig.json vitest.config.ts ./
COPY src ./src
COPY scripts ./scripts
COPY sample_docs ./sample_docs
RUN npm run build

FROM node:20-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY sample_docs ./sample_docs
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh && useradd -m appuser && chown -R appuser:appuser /app
USER appuser
EXPOSE 3001
ENV PORT=3001
ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "dist/src/index.js"]