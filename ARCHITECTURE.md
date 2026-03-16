# Architecture

## Overview
This project is a Moleculer-based microservice demo for a pizzeria ordering flow.
It is designed as a student project to demonstrate service boundaries, broker-based communication, Docker orchestration, and resilience patterns.

## Topology
- Frontend: static HTML/JS UI
- API Gateway (`moleculer-web`): REST entrypoint at `/api`
- Chatbot-Service: natural-language order assistant backed by Gemini
- Menu-Service: source of truth for menu and stock (PostgreSQL)
- Order-Service: order lifecycle and order storage (SQLite file)
- NATS: Moleculer transporter
- Jaeger: distributed tracing UI

## Service Responsibilities
- `api-gateway`
  - Exposes public HTTP endpoints.
  - Routes requests to internal Moleculer actions.
  - enforces CORS
  - Resilience features
- `menu-service`
  - Returns menu data.
  - Owns stock consistency via atomic actions:
    - `reserveStock`
    - `releaseStock`
  - Exposes `setStock` as admin-style absolute stock setter.
- `order-service`
  - Owns order state and order item changes.
  - Persists orders to SQLite (`orders.db`) with Docker volume mount.
  - Calls menu stock actions during add/remove operations.
- `chatbot-service`
  - Generates responses and cart operations from user messages.
  - Uses in-memory `sessions` map for chat context per service instance.

## Communication Model
- Services communicate via Moleculer actions over NATS.
- API Gateway performs HTTP -> action mapping.
- Order-Service invokes Menu-Service stock actions synchronously.

## Consistency Approach (Demo Scope)
- Menu stock updates are atomic in PostgreSQL (`reserveStock`/`releaseStock`).
- Menu startup seeding does not reset existing stock amounts by default.
  - Reset behavior is opt-in via `MENU_RESEED_STOCK=true`.
- Order updates use local compensation:
  - if order persistence fails after reserve, it attempts `releaseStock`.
  - if order persistence fails after release, it attempts `reserveStock`.
- This is intentionally simpler than full saga/outbox orchestration.

## Resilience Features
- Retry policy enabled in broker configs.
- Circuit breaker enabled in gateway.
- Tracing enabled with Jaeger exporter.

## Known Demo Limitations
- Chatbot conversation state is in-memory per instance (`sessions` map), so cross-replica continuity is not guaranteed.
- Order-Service replicas currently share one SQLite file for demo simplicity. This is acceptable for showcasing round-robin behavior, but not ideal for production-scale write concurrency.
- Admin endpoint (`POST /api/menu`) is intentionally exposed for demo/testing; in production it should be protected.
