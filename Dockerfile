FROM node:22-alpine

WORKDIR /app

# Install dependencies first for layer caching
COPY package*.json ./
RUN npm ci

# Copy source and build frontend + server bundle
COPY . .
RUN npm run build

# Ensure persistent directories exist
RUN mkdir -p /app/uploads /app/backups

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

EXPOSE 3000

CMD ["node", "dist/server.cjs"]
