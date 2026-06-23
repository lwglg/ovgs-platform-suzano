# Sistema de Gestão de Ordens de Venda (`ovgs-platform-suzano`) | Visão de Arquitetura

## Conteúdo

<!-- TOC -->

- [Sistema de Gestão de Ordens de Venda ovgs-platform-suzano | Visão de Arquitetura](#sistema-de-gest%C3%A3o-de-ordens-de-venda-ovgs-platform-suzano--vis%C3%A3o-de-arquitetura)
    - [Conteúdo](#conte%C3%BAdo)
    - [Motivações e decisões técnicas](#motiva%C3%A7%C3%B5es-e-decis%C3%B5es-t%C3%A9cnicas)
        - [Idiomas e nomenclaturas de eventos](#idiomas-e-nomenclaturas-de-eventos)
    - [Composição da plataforma](#composi%C3%A7%C3%A3o-da-plataforma)
    - [Entidades e seus relacionamentos](#entidades-e-seus-relacionamentos)
    - [Modelagem de transição de estados](#modelagem-de-transi%C3%A7%C3%A3o-de-estados)
    - [Casos de uso e diagramas de sequência](#casos-de-uso-e-diagramas-de-sequ%C3%AAncia)
        - [UC-01: Criar a ordem de venda](#uc-01-criar-a-ordem-de-venda)
        - [UC-02: Evoluir estado da ordem de venda via máquina finita de estados](#uc-02-evoluir-estado-da-ordem-de-venda-via-m%C3%A1quina-finita-de-estados)
        - [UC-03: Agendamento / reagendamento de ordem de venda](#uc-03-agendamento--reagendamento-de-ordem-de-venda)
    - [Mecanismo de auditoria event-driven](#mecanismo-de-auditoria-event-driven)
        - [Tópicos utilizados no barramento de mensageria NATS](#t%C3%B3picos-utilizados-no-barramento-de-mensageria-nats)
        - [Esquema de dados que compõe um evento de auditoria](#esquema-de-dados-que-comp%C3%B5e-um-evento-de-auditoria)
    - [O que deseja fazer?](#o-que-deseja-fazer)

<!-- /TOC -->

## Motivações e decisões técnicas

Em termos de decisões de projeto, as mesmas podem ser sumarizadas como seguem:

| Decisão                                     | Justificativa                                                                                      |
|---------------------------------------------|----------------------------------------------------------------------------------------------------|
| **Banco de dados por serviço**              | Isolamento total; alterações de esquema em um serviço não quebram os outros                        |
| **Snapshot do item em `order_items`**       | O histórico do pedido permanece imutável, mesmo se o nome ou preço do item mudarem depois          |
| **Grupos de fila do NATS**                  | Cada serviço assina usando um grupo de fila → entrega única (*exactly-once*) no cluster do serviço |
| **Emissão via JetStream para auditoria**    | Padrão *fire-and-forget* pelo serviço de pedidos; auditoria com consistência eventual por design   |
| **FK entre serviços como referências UUID** | Sem transações distribuídas; consistência garantida na camada de aplicação via envio/recebimento   |
| **FSM em biblioteca compartilhada**         | Fonte única da verdade para transições válidas, importável por qualquer serviço ou teste           |
| **Seeder como `OnApplicationBootstrap`**    | Executado na inicialização se `SEED_ON_STARTUP=true`; idempotente (verifica SKU antes de inserir)  |

### Idiomas e nomenclaturas de eventos

Existe também uma outra decisão tomada, de ordem mais pessoal, associada à nomenciatura dos possíveis estados associados a um ordem de venda. Haja vista que os estados foram enunciados no [documento](../../docs/pdf/Desafio%20Técnico%20Sistema%20de%20Gestão%20de%20Ordens%20de%20Venda.pdf) original de especificação em Português, por uma questão de consistência com o idioma usado na base de código, assim também como o utilizado nos nomes de tópicos (_subjects_) de eventos publicados via NATS e no eventos de auditoria, associados às alterações de dados nos domínios dos microsserviços (vide [definições](../../../backend/shared/events/index.ts)), optei por manter toda a base de código, incluindo-se os nomes de eventos, em Inglês.

## Composição da plataforma

Como resultado dessas decisões, acabei convergindo na seguinte topologia de serviços:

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
    │                  nats://msgbroker:4222                     │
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
    │                        PostgreSQL                           │
    │                       database:5000                         │
    │  customers_db  transportation_db  items_db  orders_db       │
    │  audit_db                                                   │
    └─────────────────────────────────────────────────────────────┘
```

O fluxo de eventos associados a todo o ciclo de vida, desde a sua criação até a entrega do item adquirido, pode ser também visualizado como segue:

**Event flow** (Orders → Audit via JetStream `emit`, fire-and-forget):
```
orders-service ──emit──► audit.order.created         ──► audit-service
               ──emit──► audit.order.statusChanged    ──► audit-service
               ──emit──► audit.order.scheduled        ──► audit-service
               ──emit──► audit.order.transportChanged ──► audit-service
```

> [!NOTE]
>
> Um estudo mais detalhado de outras possibilidades de encadeamento lógico entre os estados de uma ordem de venda pode ser conferido [aqui](./alternative-fsms-specs.md).

---

## Entidades e seus relacionamentos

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
│ PK  id             UUID  │        │ PK  id                      UUID │
│     code           TEXT  │        │ FK  customer_id             UUID │
│     description    TEXT  │        │ FK  transportation_type_id  UUID │
│     max_weight_kg  NUM   │        │     status                  ENUM │
│     max_volume_m3  NUM   │        │        CREATED                   │
│     active         BOOL  │        │        PLANNED                   │
│     created_at     TS    │        │        SCHEDULED                 │
│     updated_at     TS    │        │        IN_TRANSPORT              │
└──────────────────────────┘        │        DELIVERED                 │
                                    │     delivery_date           DATE │
                                    │     service_win_start       TEXT │
                                    │     service_win_end         TEXT │
                                    │     scheduling_confirmed    BOOL │
                                    │     notes                   TEXT │
                                    │     created_at              TS   │
                                    │     updated_at              TS   │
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

> **Observações acerca de referenciamento entre serviços:**
> - `shipping_orders.customer_id` e `shipping_orders.transportation_type_id` são chaves estrangeiras lógicas — a
> integridade referencial é garantida na camada de aplicação (via trocas de mensagens
> de ida e volta no NATS), e não por meio de restrições de chave estrangeira no banco de dados,
> pois cada serviço possui seu próprio banco de dados.
> - `order_items` armazena um *snapshot* de `sku`, `name` e `unit_value` no momento da criação do pedido,
> garantindo que o registro do pedido permaneça imutável diante de futuras edições dos itens.

---

## Modelagem de transição de estados

Baseado em estudo mais genérico feito [aqui](./alternative-fsms-specs.md), convergi na seguinte máquina finita de estados, a qual representa as transições permitidas entre estados, associados a uma ordem de venda:

```
                           ┌─────────────────────────────────────┐
                           │           State Legend              │
                           │  ○ = initial   ◉ = terminal        │
                           └─────────────────────────────────────┘

      ○ INÍCIO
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

  Matriz de transições válidas:
  ┌──────────────┬────────────────────────────────────────┐
  │ DE           │ PARA (permitida)                       │
  ├──────────────┼────────────────────────────────────────┤
  │ CREATED      │ PLANNED                                │
  │ PLANNED      │ SCHEDULED                              │
  │ SCHEDULED    │ IN_TRANSPORT                           │
  │ IN_TRANSPORT │ DELIVERED                              │
  │ DELIVERED    │ (N/A — final)                          │
  └──────────────┴────────────────────────────────────────┘

  Qualquer outra transição, em termos de resposta REST, retorna um 400 BAD_REQUEST
```

---

## Casos de uso e diagramas de sequência

Antes de serem de serem explorados as sequências que definem os casos de uso do sistemas, é necessário definir as condições de contorno para que se admiitam as sequências a seguir como sendo válidas:

- **Ator(es):** Cliente que consome a API, e.g. aplicação frontend ou outro serviço em nuvem habilitado a integrar-se com a plataforma em questão;
- **Pré-condições:**
  - Cliente devidamente cadastrado;
  - Tipo de transporte já está autorizado para o cliente em questão;
  - Itens de venda existem no banco de dados;
- **Pós-condições:**
  - Ordem de venda criada com status `CREATED`;
  - Evento de auditoria emitido/engatilhado.

### UC-01: Criar a ordem de venda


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

### UC-02: Evoluir estado da ordem de venda (via máquina finita de estados)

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

### UC-03: Agendamento / reagendamento de ordem de venda 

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

## Mecanismo de auditoria (event-driven)

### Tópicos utilizados no barramento de mensageria (NATS)

| Subject                        | Pattern | Publisher   | Consumer  |
|--------------------------------|---------|-------------|-----------|
| `audit.order.created`          | emit    | orders-svc  | audit-svc |
| `audit.order.statusChanged`    | emit    | orders-svc  | audit-svc |
| `audit.order.scheduled`        | emit    | orders-svc  | audit-svc |
| `audit.order.transportChanged` | emit    | orders-svc  | audit-svc |
| `audit.findAll`                | send    | api-gateway | audit-svc |
| `audit.findByOrderId`          | send    | api-gateway | audit-svc |

### Esquema de dados que compõe um evento de auditoria

```typescript
interface AuditEventPayload {
  occurredAt: string;          // ISO-8601 — quado o evento associado à RN ocorre
  actionType: AuditActionType; // ORDER_CREATED | ORDER_STATUS_CHANGED | ...
  affectedEntity: string;      // 'ShippingOrder'
  affectedEntityId: string;    // UUID da ordem de venda
  previousState?: {            // null para eventos de criação
    status?: OrderStatus;
    deliveryDate?: string;
    // ...
  };
  newState?: {                 // sempre presente
    status?: OrderStatus;
    deliveryDate?: string;
    // ...
  };
  metadata?: Record<string, unknown>;
}
```

> [!NOTE]
>
> O monitoramento do funcionamento do barramento de mensageria NATS, assim como os pares (subject, payload), pode ser feito através de [http://localhost:8222][http://localhost:8222)

---

## O que deseja fazer?

- [Voltar ao topo](#conteúdo)
- [Voltar à raíz](../../../README.md)
- [Referência rápida de API](./api-quick-reference.specs.md)
- [[SPIKE] Estado de uma ordem de venda](./alternative-fsms-specs.md)
