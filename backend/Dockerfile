# ── Étape 1 : Build ──────────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci

# Générer le client Prisma avant la compilation
RUN npx prisma generate

COPY . .

RUN npm run build

# ── Étape 2 : Image de production (légère) ────────────────────────────────────
FROM node:20-alpine AS production
WORKDIR /app

ENV NODE_ENV=production

# Copier uniquement ce qui est nécessaire à l'exécution
COPY --from=builder /app/dist          ./dist
COPY --from=builder /app/node_modules  ./node_modules
COPY --from=builder /app/prisma        ./prisma
COPY --from=builder /app/package.json  ./

# Dossier uploads (persistant via volume Railway)
RUN mkdir -p uploads

EXPOSE 3000

# Appliquer les migrations Prisma puis démarrer l'app
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main"]
