FROM node:20-alpine

WORKDIR /app

# Install dependencies first (cached layer — rebuilds only when package files change)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy application source
COPY server.js ./
COPY src ./src
COPY public ./public
COPY scripts ./scripts

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "server.js"]
