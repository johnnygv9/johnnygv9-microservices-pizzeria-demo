## For Development

### 1. Run npm install locally for each service:

```bash
# From inside /Projekt run:
   cd api-gateway && npm install &&\
   cd ../menu-service && npm install &&\
   cd ../order-service && npm install &&\
   cd ../chatbot-service && npm install
```
### 2. Start Services

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

This merges the base Compose file (docker-compose.yml) with the development override (docker-compose.dev.yml)
- Mounts your local code so changes are immediately reflected inside the container
- Enables live reload using node --watch