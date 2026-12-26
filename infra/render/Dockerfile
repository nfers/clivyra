# Imagem da demonstração grátis (Render). API e web no mesmo container, porque
# o plano grátis não aceita tráfego privado entre serviços.
# O contexto de build é a raiz do repositório.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/types/package.json packages/types/package.json
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone NEXT_PUBLIC_DEMO_MODE=true
RUN npm run db:generate && npm run build
# A CLI do Prisma continua instalada depois do prune: é ela que aplica as migrations.
RUN npm prune --omit=dev && node_modules/.bin/prisma --version

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production DEMO_MODE=true
COPY --from=build /app/package.json /app/prisma.config.ts ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/web/.next/standalone ./web
COPY --from=build /app/apps/web/.next/static ./web/apps/web/.next/static
COPY --from=build /app/apps/web/public ./web/apps/web/public
COPY infra/render/start.mjs ./start.mjs
RUN mkdir .local-storage && chown node:node .local-storage
USER node
EXPOSE 10000
CMD ["node", "start.mjs"]
