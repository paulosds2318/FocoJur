# syntax=docker/dockerfile:1
FROM node:24-slim AS base
RUN npm install -g pnpm@12.21.0
WORKDIR /app

FROM base AS deps
# pnpm-workspace.yaml guarda as overrides do pnpm: sem ele o lockfile "não bate" e o install --frozen-lockfile falha
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# --ignore-scripts: o pnpm recente aborta quando há scripts de instalação não aprovados (esbuild/sharp não precisam deles aqui)
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# valor só do build (o next build carrega o módulo de login para coletar as páginas e reclama sem segredo); não vai para a imagem final,
# o segredo real chega em tempo de execução pelo Secrets Manager
RUN BETTER_AUTH_SECRET=segredo-so-do-build-0123456789abcdef0123456789abcdef BETTER_AUTH_URL=http://localhost:3100 pnpm build

FROM base AS runner
ENV NODE_ENV=production PORT=3100 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# migrations versionadas (aplique com `pnpm db:migrate` como tarefa única antes de subir a versão)
COPY --from=build /app/src/db/migrations ./src/db/migrations
EXPOSE 3100
CMD ["node", "server.js"]

# Worker (rotinas agendadas e robô): docker build --target worker -t focojur-worker .
FROM base AS worker
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
CMD ["pnpm", "worker"]
