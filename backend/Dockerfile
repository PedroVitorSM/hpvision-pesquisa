# Etapa 1: compilação do backend (TypeScript -> JavaScript).
FROM node:22-alpine AS build
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build

# Etapa final: dependências de produção, backend compilado, frontend pré-compilado (host) e landing.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=build /app/dist ./dist
COPY backend/migrations ./migrations
COPY frontend/dist ./frontend/dist
COPY frontend/landing/dist-base-2026-10-26 ./frontend/landing/dist
EXPOSE 3001
CMD ["node", "dist/index.js"]
