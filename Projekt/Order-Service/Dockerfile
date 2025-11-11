# ---- Base image ----
FROM node:20-alpine

# ---- Env defaults (kannst du in Compose/Env überschreiben) ----
ENV NODE_ENV=production \
    SERVICE_NAME=order-service \
    TRANSPORTER=TCP \
    JAEGER_AGENT_HOST=jaeger \
    JAEGER_AGENT_PORT=6832 \
    LOG_LEVEL=info

# ---- App dir ----
WORKDIR /app

# ---- Nur Package-Dateien kopieren (bessere Caching-Layer) ----
COPY package*.json ./

# ---- Prod-Dependencies installieren ----
# npm v9+: --omit=dev ersetzt --only=production
RUN npm ci --omit=dev

# ---- Restlichen Code kopieren ----
COPY . .

# ---- Als nicht-root laufen (node-User existiert im offiziellen Image) ----
USER node

# ---- Optional: Expose für Moleculer TCP Transporter (Standard 7000) ----
# Falls du einen anderen Transporter/Port nutzt, anpassen oder entfernen.
EXPOSE 7000

# ---- Start ----
CMD ["node", "index.js"]
