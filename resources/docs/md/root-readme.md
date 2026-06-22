# Shipping Order Management Platform

Event-driven backend built with **NestJS microservices**, **NATS + JetStream**, and **PostgreSQL**.

## Tech Stack

| Layer | Technology |
|---|---|
| Language | TypeScript 5 |
| Framework | NestJS 10 |
| Transport | NATS 2 + JetStream |
| Database | PostgreSQL 16 (per-service) |
| ORM | TypeORM 0.3 |
| Containers | Docker + Docker Compose |
| Testing | Jest + Supertest |
| API Docs | Swagger (OpenAPI 3) |

## Project Structure

```
shipping-backend/
├── api-gateway/                 # HTTP entry point (Express + NestJS)
│   ├── src/
│   │   ├── customers/           # → NATS customers subject
│   │   ├── transportation/      # → NATS transportation subject
│   │   ├── items/               # → NATS items subject
│   │   ├── orders/              # → NATS orders subject
│   │   ├── audit/               # → NATS audit subject
│   │   └── common/              # Exception filters
│   └── test/
│       └── order-lifecycle.integration.spec.ts  ← Integration test
│
├── services/
│   ├── customers/               # Customer registration + transport auth
│   ├── transportation/          # Transportation type registry
│   ├── items/                   # Product/item catalog + seeder
│   ├── orders/                  # Core domain: order FSM + scheduling
│   │   └── src/orders/__tests__/
│   │       ├── fsm-transitions.spec.ts   ← Unit test 1
│   │       └── order-creation.spec.ts    ← Unit test 2
│   └── audit/                   # Event persistence + query
│
├── shared/                      # Shared types, FSM logic, NATS subjects
│   └── src/
│       └── events.ts            # OrderStatus, VALID_TRANSITIONS, AuditActionType
│
├── docker/
│   ├── nats.conf                # NATS + JetStream config
│   └── init-databases.sql       # Creates all 5 PostgreSQL databases
│
├── docs/
│   └── ARCHITECTURE.md          # ER diagrams, FSM, sequence diagrams
│
└── docker-compose.yml           # Full system orchestration
```

## Quick Start

```bash
# Clone and enter
git clone <repo>
cd shipping-backend

# Start all services
docker compose up --build

# Swagger UI
open http://localhost:3000/api/docs

# NATS monitoring
open http://localhost:8222
```

## Business Rules Summary

- A shipping order **requires** a transport type **pre-authorized** for that customer
- A shipping order **must have at least one item** (validated at DTO level)
- Status transitions follow a strict FSM: `CREATED → PLANNED → SCHEDULED → IN_TRANSPORT → DELIVERED`
- Any illegal transition is rejected with HTTP 400
- Every significant event is recorded to the audit log via NATS JetStream
- Item data (SKU, name, price) is **snapshotted** into the order at creation time

## Audit Events

| Event | Trigger |
|---|---|
| `ORDER_CREATED` | New shipping order persisted |
| `ORDER_STATUS_CHANGED` | Status advanced in FSM |
| `ORDER_SCHEDULED` | Delivery date + window set for first time |
| `ORDER_RESCHEDULED` | Delivery date + window updated |
| `ORDER_TRANSPORT_CHANGED` | Transportation type replaced |

## Tests

```bash
npm install --workspaces

# Unit tests
cd services/orders && npx jest --verbose

# Integration test
cd api-gateway && npx jest --verbose --testPathPattern=integration
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for full ER diagrams, FSM diagram,
use case descriptions, and sequence diagrams.
