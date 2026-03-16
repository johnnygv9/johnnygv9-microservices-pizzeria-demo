# Moderne Programmierparadigmen — Microservices Demo Portfolio

This repository is a student microservice demo for a pizzeria workflow.
It showcases Docker Compose orchestration, Moleculer service communication over NATS, and a frontend + API gateway architecture.

## Tech Stack
- Node.js + Moleculer
- NATS transporter
- PostgreSQL (Menu-Service)
- SQLite (Order-Service)
- Docker / Docker Compose
- Jaeger tracing

## Architecture Summary
- `Frontend`: static UI
- `API-Gateway`: REST entrypoint (`/api`) and action routing
- `Chatbot-Service`: natural-language assistant
- `Menu-Service`: menu + stock authority
- `Order-Service`: order state and updates

Detailed architecture notes: see `ARCHITECTURE.md`.

## Run Instructions

### Development (hot reload)
```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

### Base (no dev override)
```bash
docker compose up -d --build
```

## Endpoints
Base URL: `http://localhost:3000/api`

- `POST /chatbot`
- `GET /menu`
- `POST /menu` (admin stock set)
- `POST /order`
- `POST /cart`
- `POST /confirm`

Full API details: `docs/API-REFERENCE.md`.

## Environment
- Create `Chatbot-Service/.env` with:
```env
GEMINI_API_KEY=your_key_here
```

- Optional root `.env`:
```env
POSTGRES_PASSWORD=postgres
```

Example values: `.env.example`.

## Observability / Utilities
- Frontend UI `http://localhost:5500`
- Jaeger UI: `http://localhost:16686`
- Adminer: `http://localhost:8080`

## Demo Trade-offs (Intentional)
- Chatbot session context is stored in-memory per chatbot instance.
- Order-service replicas share one SQLite file for demo simplicity and round-robin visibility.
- Menu startup reseeding preserves DB stock by default (`MENU_RESEED_STOCK=false`); explicit reset can be enabled with `MENU_RESEED_STOCK=true`.
- Full saga/outbox orchestration is not implemented in this demo scope.

## Additional Docs
- `ARCHITECTURE.md`
- `docs/API-REFERENCE.md`
- `docs/SETUP.md`