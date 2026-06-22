# Shipping Order Management — System Documentation

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         External Clients                            │
│                    (REST HTTP / curl / Swagger)                     │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ HTTP :3000
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         API Gateway                                 │
│            (NestJS HTTP + Swagger /api/docs)                        │
│                                                                     │
│  /customers   /transportation-types   /items   /orders   /audit     │
└──────────┬──────────┬──────────┬─────────────┬──────────┬───────────┘
           │          │          │             │          │
           │      NATS request-reply (send/receive)       │
           │                                              │
    ┌──────┴──────────────────────────────────────────────┴──────┐
    │                   NATS + JetStream                         │
    │                  nats://nats:4222                          │
    └──────┬──────────┬───────────┬───────────┬────────┬─────────┘
           │          │           │           │        │
           ▼          ▼           ▼           ▼        ▼
    ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────┐ ┌──────────┐
    │Customers │ │Transport │ │  Items   │ │Orders│ │  Audit   │
    │ Service  │ │ Service  │ │ Service  │ │Svc   │ │ Service  │
    │          │ │          │ │+ Seeder  │ │      │ │          │
    └────┬─────┘ └────┬─────┘ └────┬─────┘ └──┬───┘ └────┬─────┘
         │            │            │           │          │
         ▼            ▼            ▼           ▼          ▼
    ┌─────────────────────────────────────────────────────────────┐
    │                    PostgreSQL :5432                         │
    │  customers_db  transportation_db  items_db  orders_db       │
    │  audit_db                                                   │
    └─────────────────────────────────────────────────────────────┘
```

**Event flow** (Orders → Audit via JetStream `emit`, fire-and-forget):
```
orders-service ──emit──► audit.order.created         ──► audit-service
               ──emit──► audit.order.statusChanged    ──► audit-service
               ──emit──► audit.order.scheduled        ──► audit-service
               ──emit──► audit.order.transportChanged ──► audit-service
```

---

## 2. Entity Relationship Diagram (ER)

```
┌──────────────────────┐           ┌─────────────────────────────────┐
│       customers      │           │    customer_transport_          │
│──────────────────────│           │      authorizations             │
│ PK  id          UUID │◄──────────│─────────────────────────────────│
│     name        TEXT │  1      * │ FK  customer_id         UUID    │
│     document    TEXT │           │ FK  transport_type_id   UUID    │
│     address     TEXT │           └─────────────────┬───────────────┘
│     email       TEXT │                             │
│     phone       TEXT │                             │ *
│     active      BOOL │                             ▼
│     created_at  TS   │           ┌─────────────────────────────────┐
│     updated_at  TS   │           │    transport_types_ref          │
└──────────────────────┘           │  (local read-model in           │
                                   │   customers_db)                 │
                                   │─────────────────────────────────│
                                   │ PK  id          UUID            │
                                   │     code        TEXT (unique)   │
                                   │     description TEXT            │
                                   └─────────────────────────────────┘


┌──────────────────────────┐        ┌──────────────────────────────────┐
│   transportation_types   │        │        shipping_orders           │
│──────────────────────────│        │──────────────────────────────────│
│ PK  id             UUID  │        │ PK  id                   UUID    │
│     code           TEXT  │        │ FK  customer_id           UUID   │
│     description    TEXT  │        │ FK  transportation_type_id UUID  │
│     max_weight_kg  NUM   │        │     status          ENUM         │
│     max_volume_m3  NUM   │        │        CREATED                   │
│     active         BOOL  │        │        PLANNED                   │
│     created_at     TS    │        │        SCHEDULED                 │
│     updated_at     TS    │        │        IN_TRANSPORT              │
└──────────────────────────┘        │        DELIVERED                 │
                                    │     delivery_date    DATE        │
                                    │     service_win_start TEXT       │
                                    │     service_win_end   TEXT       │
                                    │     scheduling_confirmed BOOL    │
                                    │     notes             TEXT       │
                                    │     created_at        TS         │
                                    │     updated_at        TS         │
                                    └──────────────┬───────────────────┘
                                                   │ 1
                                                   │
                                                   │ *
                                    ┌──────────────┴───────────────────┐
                                    │          order_items             │
                                    │──────────────────────────────────│
                                    │ PK  id          UUID             │
                                    │ FK  order_id    UUID  (cascade)  │
                                    │     item_id     UUID             │
                                    │     sku         TEXT  (snapshot) │
                                    │     name        TEXT  (snapshot) │
                                    │     quantity    INT              │
                                    │     unit_value  NUM   (snapshot) │
                                    └──────────────────────────────────┘


┌─────────────────────────┐         ┌──────────────────────────────────┐
│          items          │         │          audit_events            │
│─────────────────────────│         │──────────────────────────────────│
│ PK  id          UUID    │         │ PK  id                  UUID     │
│     sku         TEXT UQ │         │     occurred_at          TS      │
│     name        TEXT    │         │     action_type          ENUM    │
│     description TEXT    │         │        ORDER_CREATED             │
│     category    TEXT    │         │        ORDER_STATUS_CHANGED      │
│     weight_kg   NUM     │         │        ORDER_SCHEDULED           │
│     volume_m3   NUM     │         │        ORDER_RESCHEDULED         │
│     unit_value  NUM     │         │        ORDER_TRANSPORT_CHANGED   │
│     active      BOOL    │         │     affected_entity      TEXT    │
│     created_at  TS      │         │     affected_entity_id   UUID    │
│     updated_at  TS      │         │     previous_state       JSONB   │
└─────────────────────────┘         │     new_state            JSONB   │
                                    │     metadata             JSONB   │
                                    │     recorded_at          TS      │
                                    └──────────────────────────────────┘
```

> **Note on cross-service references:** `shipping_orders.customer_id` and
> `shipping_orders.transportation_type_id` are logical foreign keys — the
> referential integrity is enforced at the application layer (via NATS
> round-trips), not via DB-level FK constraints, because each service owns its
> own database.  `order_items` stores a snapshot of `sku`, `name`, and
> `unit_value` at order-creation time, ensuring the order record is immutable
> against future item edits.

---

## 3. Shipping Order Finite-State Machine

```
                           ┌─────────────────────────────────────┐
                           │           State Legend              │
                           │  ○ = initial   ◉ = terminal         │
                           └─────────────────────────────────────┘

      ○ START
        │
        ▼
  ┌───────────┐   PLAN order      ┌───────────┐
  │  CREATED  │─────────────────► │  PLANNED  │
  └───────────┘                   └─────┬─────┘
                                        │
                               SCHEDULE │ (set delivery date
                               order    │  & service window)
                                        ▼
                                  ┌───────────┐
                                  │ SCHEDULED │
                                  └─────┬─────┘
                                        │
                                DISPATCH│ (vehicle assigned,
                                order   │  in transit)
                                        ▼
                                ┌─────────────┐
                                │ IN_TRANSPORT│
                                └──────┬──────┘
                                       │
                              CONFIRM  │ (proof of delivery)
                              delivery │
                                       ▼
                                ┌───────────┐
                                │ DELIVERED │ ◉
                                └───────────┘

  Valid transitions matrix:
  ┌──────────────┬────────────────────────────────────────┐
  │ FROM         │ TO (allowed)                           │
  ├──────────────┼────────────────────────────────────────┤
  │ CREATED      │ PLANNED                                │
  │ PLANNED      │ SCHEDULED                              │
  │ SCHEDULED    │ IN_TRANSPORT                           │
  │ IN_TRANSPORT │ DELIVERED                              │
  │ DELIVERED    │ (none — terminal)                      │
  └──────────────┴────────────────────────────────────────┘

  Any other transition → 400 Bad Request
```

---

## 4. Use Cases & Sequence Diagrams

### UC-01: Create Shipping Order

**Actors:** API Client  
**Preconditions:** Customer exists; transportation type is authorized for customer; items exist  
**Postconditions:** Order created with status CREATED; audit event emitted

```
Client          API Gateway      Orders Svc     Customers Svc   Items Svc    Audit Svc
  │                  │               │               │              │             │
  │─POST /orders────►│               │               │              │             │
  │                  │──send──────►  │               │              │             │
  │                  │  ORDER_CREATE │               │              │             │
  │                  │               │               │              │             │
  │                  │               │─send──────────►              │             │
  │                  │               │ isTransportAuthorized?       │             │
  │                  │               │◄──────────────┤              │             │
  │                  │               │  true/false   │              │             │
  │                  │               │               │              │             │
  │                  │               │  [if false → throw 400]      │             │
  │                  │               │               │              │             │
  │                  │               │─send─────────────────────────►             │
  │                  │               │               │  findByIds   │             │
  │                  │               │◄─────────────────────────────┤             │
  │                  │               │               │  [Item]      │             │
  │                  │               │               │              │             │
  │                  │               │  [if any missing → throw 404]│             │
  │                  │               │               │              │             │
  │                  │               │  persist order + items       │             │
  │                  │               │               │              │             │
  │                  │               │─emit──────────────────────────────────────►│
  │                  │               │ audit.order.created                        │
  │                  │               │               │              │  persist    │
  │                  │◄──────────────┤               │              │  audit_event│
  │◄─201 Order───────┤               │               │              │             │
```

### UC-02: Advance Order Status (FSM)

```
Client          API Gateway      Orders Svc                      Audit Svc
  │                  │               │                               │
  │─PATCH /orders    │               │                               │
  │  /:id/status────►│               │                               │
  │                  │──send──────►  │                               │
  │                  │  ORDER_UPDATE │                               │
  │                  │  _STATUS      │                               │
  │                  │               │ load order from DB            │
  │                  │               │                               │
  │                  │               │ validate FSM transition       │
  │                  │               │ isValidTransition(from, to)   │
  │                  │               │                               │
  │                  │               │ [if invalid → throw 400]      │
  │                  │               │                               │
  │                  │               │ persist new status            │
  │                  │               │                               │
  │                  │               │─emit──────────────────────────►
  │                  │               │ audit.order.statusChanged     │
  │                  │               │ { prev: old, new: new }       │
  │                  │◄──────────────┤                               │
  │◄─200 Order───────┤               │                               │
```

### UC-03: Schedule / Reschedule Order

```
Client          API Gateway      Orders Svc                      Audit Svc
  │                  │               │                               │
  │─POST /orders     │               │                               │
  │  /:id/schedule──►│               │                               │
  │                  │──send──────►  │                               │
  │                  │  ORDER_SCHEDULE                               │
  │                  │               │ load order                    │
  │                  │               │ isReschedule = !!deliveryDate │
  │                  │               │ set deliveryDate, window      │
  │                  │               │ schedulingConfirmed = true    │
  │                  │               │ persist                       │
  │                  │               │─emit──────────────────────────►
  │                  │               │ audit.order.scheduled         │
  │                  │               │  (or .rescheduled)            │
  │                  │◄──────────────┤                               │
  │◄─201 Order───────┤               │                               │
```

---

## 5. Event-Driven Audit Mechanism

### NATS Subjects

| Subject                           | Pattern | Publisher     | Consumer      |
|-----------------------------------|---------|---------------|---------------|
| `audit.order.created`             | emit    | orders-svc    | audit-svc     |
| `audit.order.statusChanged`       | emit    | orders-svc    | audit-svc     |
| `audit.order.scheduled`           | emit    | orders-svc    | audit-svc     |
| `audit.order.transportChanged`    | emit    | orders-svc    | audit-svc     |
| `audit.findAll`                   | send    | api-gateway   | audit-svc     |
| `audit.findByOrderId`             | send    | api-gateway   | audit-svc     |

### Audit Event Schema

```typescript
interface AuditEventPayload {
  occurredAt: string;          // ISO-8601 — when the business event happened
  actionType: AuditActionType; // ORDER_CREATED | ORDER_STATUS_CHANGED | ...
  affectedEntity: string;      // 'ShippingOrder'
  affectedEntityId: string;    // UUID of the order
  previousState?: {            // null for creation events
    status?: OrderStatus;
    deliveryDate?: string;
    // ...
  };
  newState?: {                 // always present
    status?: OrderStatus;
    deliveryDate?: string;
    // ...
  };
  metadata?: Record<string, unknown>;
}
```

---

## 6. API Reference

### Customers — `/api/v1/customers`

| Method | Path            | Description                    |
|--------|-----------------|--------------------------------|
| POST   | `/`             | Create customer                |
| GET    | `/`             | List customers (name, document)|
| GET    | `/:id`          | Get customer detail            |
| PATCH  | `/:id`          | Edit customer / auth types     |

### Transportation Types — `/api/v1/transportation-types`

| Method | Path            | Description                    |
|--------|-----------------|--------------------------------|
| POST   | `/`             | Register type (CAMINHAO, etc.) |
| GET    | `/`             | List types                     |
| GET    | `/:id`          | Get type detail                |
| PATCH  | `/:id`          | Edit type                      |

### Items — `/api/v1/items`

| Method | Path            | Description                    |
|--------|-----------------|--------------------------------|
| POST   | `/`             | Create item (SKU)              |
| GET    | `/`             | List items (sku, name, cat.)   |
| PATCH  | `/:id`          | Edit item                      |

### Shipping Orders — `/api/v1/orders`

| Method | Path                    | Description                         |
|--------|-------------------------|-------------------------------------|
| POST   | `/`                     | Create order                        |
| GET    | `/`                     | List orders (status/customer/type/date) |
| GET    | `/:id`                  | Order detail                        |
| PATCH  | `/:id/status`           | Advance FSM status                  |
| POST   | `/:id/schedule`         | Set delivery date & window          |
| PATCH  | `/:id/reschedule`       | Change delivery schedule            |
| GET    | `/:id/audit`            | Full audit trail for order          |

### Audit — `/api/v1/audit`

| Method | Path  | Query params                            | Description          |
|--------|-------|-----------------------------------------|----------------------|
| GET    | `/`   | affectedEntityId, actionType, from, to  | Query audit events   |

---

## 7. Running the System

### Prerequisites
- Docker ≥ 24, Docker Compose v2

### Start all services
```bash
docker compose up --build
```

### Swagger UI
```
http://localhost:3000/api/docs
```

### NATS monitoring
```
http://localhost:8222
```

### Quick smoke test (curl)
```bash
# 1. Create a transportation type
curl -X POST http://localhost:3000/api/v1/transportation-types \
  -H 'Content-Type: application/json' \
  -d '{"code":"CAMINHAO","description":"Caminhão toco 3/4","maxWeightKg":8000}'

# 2. Create a customer and authorize the type
curl -X POST http://localhost:3000/api/v1/customers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Empresa ABC","document":"12345678000199","authorizedTransportTypeIds":["<type-id>"]}'

# 3. Create a shipping order
curl -X POST http://localhost:3000/api/v1/orders \
  -H 'Content-Type: application/json' \
  -d '{"customerId":"<cust-id>","transportationTypeId":"<type-id>","items":[{"itemId":"<item-id>","quantity":2}]}'

# 4. Advance status
curl -X PATCH http://localhost:3000/api/v1/orders/<order-id>/status \
  -H 'Content-Type: application/json' \
  -d '{"status":"PLANNED"}'

# 5. Check audit trail
curl http://localhost:3000/api/v1/orders/<order-id>/audit
```

### Run tests
```bash
# From the monorepo root — install deps first
npm install --workspaces

# Unit tests (orders service — FSM + creation)
cd services/orders && npx jest

# Integration test (API gateway lifecycle)
cd api-gateway && npx jest --testPathPattern=integration
```

---

## 8. Design Decisions

| Decision | Rationale |
|---|---|
| **Database-per-service** | Full isolation; schema changes in one service cannot break others |
| **Item snapshot in order_items** | Order history is immutable even if item name/price changes later |
| **NATS queue groups** | Each service subscribes with a queue group → exactly-one-delivery within a service cluster |
| **JetStream emit for audit** | Fire-and-forget from orders service; audit is eventually consistent by design |
| **Cross-service FK as UUID references** | No distributed transactions; consistency enforced at application layer via send/receive |
| **FSM in shared library** | Single source of truth for valid transitions, importable by any service or test |
| **Seeder as OnApplicationBootstrap** | Triggered at startup if `SEED_ON_STARTUP=true`, idempotent (checks SKU before insert) |
