# ---- Base image ----
FROM node:20-alpine

# ---- Env defaults ----
ENV NODE_ENV=production \
    SERVICE_NAME=order-service \
    TRANSPORTER=TCP \
    JAEGER_AGENT_HOST=jaeger \
    JAEGER_AGENT_PORT=6832 \
    LOG_LEVEL=info

# ---- App dir ----
WORKDIR /app


COPY package*.json ./


RUN npm ci --omit=dev


COPY . .


USER node


EXPOSE 7000

# ---- Start ----
CMD ["npm", "start"]
