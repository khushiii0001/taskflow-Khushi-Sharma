# Multi-stage: install prod deps, then minimal runtime with SQL migrations beside the app.
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY migrations /migrations
ENV MIGRATIONS_PATH=/migrations
EXPOSE 8080
CMD ["node", "src/server.js"]
