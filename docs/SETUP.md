# Setup & Troubleshooting

## Prerequisites
- Docker Desktop (Compose v2)
- (Optional) Node.js if you run services outside containers
- Gemini API key for Chatbot-Service

## Environment
Create `Chatbot-Service/.env`:
```env
GEMINI_API_KEY=your_key_here
```

Optional root `.env` for database password override:
```env
POSTGRES_PASSWORD=postgres
```

## Run (Development)
```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

## Run (Base)
```bash
docker compose -f docker-compose.yml up -d --build
```

## Useful URLs
- API Gateway: `http://localhost:3000/api`
- Jaeger UI: `http://localhost:16686`
- Adminer: `http://localhost:8080`

## Troubleshooting
### Chatbot returns errors
- Ensure `GEMINI_API_KEY` is present in `Chatbot-Service/.env`.
- Check logs:
```bash
docker compose logs chatbot-service1 --tail=200
```

### Menu-Service cannot connect to DB
- Ensure `menu-db` is healthy:
```bash
docker compose ps
```
- Confirm `POSTGRES_PASSWORD` values match between service and DB.

### Orders disappear unexpectedly
- Ensure `order-db-data` volume exists and is mounted.
- Confirm `ORDER_DB_PATH=/data/orders.db` in order-service containers.

### Unexpected ordering behavior across replicas
- For this demo, order-service replicas share one SQLite file for simplicity.
- This is fine for showcasing round-robin, but not production-grade write scaling.
