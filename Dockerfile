# Estágio de build: instala dependências e gera a saída standalone do Next.js.
FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json next.config.ts postcss.config.mjs ./
COPY src ./src
RUN npm run build

# Estágio final: só a saída standalone, os arquivos estáticos e o preload client-ip.cjs (IP do socket para a api), como usuário não root.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/src/server/client-ip.cjs ./client-ip.cjs
USER node
EXPOSE 3000
CMD ["node", "--require", "./client-ip.cjs", "server.js"]
