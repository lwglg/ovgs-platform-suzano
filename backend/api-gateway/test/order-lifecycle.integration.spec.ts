/**
 * Integration Test: Full Shipping Order Lifecycle
 *
 * Tests the complete order lifecycle end-to-end through the API Gateway HTTP
 * layer, with the NATS client mocked at the module boundary. Validates:
 *
 *  1. POST   /orders              → create order (CREATED)
 *  2. PATCH  /orders/:id/status   → advance to PLANNED
 *  3. POST   /orders/:id/schedule → set delivery date + service window
 *  4. PATCH  /orders/:id/status   → advance SCHEDULED → IN_TRANSPORT → DELIVERED
 *  5. GET    /orders/:id/audit    → full audit trail returned
 *  6. GET    /orders?filters      → filter by status + customerId
 *  7. PATCH  /orders/:id/reschedule
 *
 * Negative cases:
 *  - 400 on illegal FSM transition (microservice rejects)
 *  - 404 on unknown order ID
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { of, throwError } from 'rxjs';
import supertest from 'supertest';

import { CustomersController } from '../src/customers/customers.controller';
import { TransportationController } from '../src/transportation/transportation.controller';
import { ItemsController } from '../src/items/items.controller';
import { OrdersController } from '../src/orders/orders.controller';
import { AuditController } from '../src/audit/audit.controller';
import { AllExceptionsFilter } from '../src/common/rpc-exception.filter';
import { NATS_SUBJECTS, OrderStatus } from '@shipping/shared';

// ── Fixtures ──────────────────────────────────────────────────────────────────

const ORDER_ID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const CUSTOMER_ID = 'c1000000-0000-0000-0000-000000000001';
const TRANSPORT_ID = 't2000000-0000-0000-0000-000000000002';
const ITEM_ID = 'a3000000-0000-0000-0000-000000000003';

function makeOrder(status: OrderStatus, extra: Record<string, unknown> = {}) {
    return {
        id: ORDER_ID,
        customerId: CUSTOMER_ID,
        transportationTypeId: TRANSPORT_ID,
        status,
        schedulingConfirmed: false,
        items: [{ id: 'oi-1', itemId: ITEM_ID, sku: 'ELET-001', name: 'TV 4K', quantity: 1 }],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...extra,
    };
}

const AUDIT_TRAIL = [
    {
        id: 'audit-1',
        actionType: 'ORDER_CREATED',
        affectedEntity: 'ShippingOrder',
        affectedEntityId: ORDER_ID,
        previousState: null,
        newState: { status: 'CREATED' },
        occurredAt: new Date().toISOString(),
    },
    {
        id: 'audit-2',
        actionType: 'ORDER_STATUS_CHANGED',
        affectedEntity: 'ShippingOrder',
        affectedEntityId: ORDER_ID,
        previousState: { status: 'CREATED' },
        newState: { status: 'PLANNED' },
        occurredAt: new Date().toISOString(),
    },
];

// ─────────────────────────────────────────────────────────────────────────────

describe('API Gateway — Full Order Lifecycle (Integration)', () => {
    let app: INestApplication;
    let natsClient: { send: jest.Mock; emit: jest.Mock };

    beforeAll(async () => {
        natsClient = { send: jest.fn(), emit: jest.fn() };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [
                CustomersController,
                TransportationController,
                ItemsController,
                OrdersController,
                AuditController,
            ],
            providers: [
                { provide: 'NATS_CLIENT', useValue: natsClient },
                { provide: APP_FILTER, useClass: AllExceptionsFilter },
            ],
        }).compile();

        app = module.createNestApplication();
        app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
        app.setGlobalPrefix('api/v1');
        await app.init();
    });

    afterAll(async () => {
        await app.close();
    });
    afterEach(() => jest.clearAllMocks());

    const http = () => supertest(app.getHttpServer());

    // ── 1. Create order ─────────────────────────────────────────────────────────

    describe('POST /api/v1/orders — Create order', () => {
        it('returns 201 with CREATED status and correct shape', async () => {
            natsClient.send.mockReturnValue(of(makeOrder(OrderStatus.CREATED)));

            const res = await http()
                .post('/api/v1/orders')
                .send({
                    customerId: CUSTOMER_ID,
                    transportationTypeId: TRANSPORT_ID,
                    items: [{ itemId: ITEM_ID, quantity: 1 }],
                })
                .expect(201);

            expect(res.body.id).toBe(ORDER_ID);
            expect(res.body.status).toBe(OrderStatus.CREATED);
            expect(res.body.items).toHaveLength(1);
            expect(natsClient.send).toHaveBeenCalledWith(
                NATS_SUBJECTS.ORDER_CREATE,
                expect.objectContaining({ customerId: CUSTOMER_ID }),
            );
        });
    });

    // ── 2. Advance CREATED → PLANNED ────────────────────────────────────────────

    describe('PATCH /api/v1/orders/:id/status — Advance to PLANNED', () => {
        it('returns 200 with PLANNED status', async () => {
            natsClient.send.mockReturnValue(of(makeOrder(OrderStatus.PLANNED)));

            const res = await http()
                .patch(`/api/v1/orders/${ORDER_ID}/status`)
                .send({ status: OrderStatus.PLANNED })
                .expect(200);

            expect(res.body.status).toBe(OrderStatus.PLANNED);
            expect(natsClient.send).toHaveBeenCalledWith(NATS_SUBJECTS.ORDER_UPDATE_STATUS, {
                id: ORDER_ID,
                dto: { status: OrderStatus.PLANNED },
            });
        });
    });

    // ── 3. Schedule delivery ─────────────────────────────────────────────────────

    describe('POST /api/v1/orders/:id/schedule — Set delivery schedule', () => {
        it('returns scheduled order with confirmed flag and delivery date', async () => {
            const scheduled = makeOrder(OrderStatus.PLANNED, {
                deliveryDate: '2025-03-15',
                serviceWindowStart: '08:00',
                serviceWindowEnd: '12:00',
                schedulingConfirmed: true,
            });
            natsClient.send.mockReturnValue(of(scheduled));

            const res = await http()
                .post(`/api/v1/orders/${ORDER_ID}/schedule`)
                .send({
                    deliveryDate: '2025-03-15',
                    serviceWindowStart: '08:00',
                    serviceWindowEnd: '12:00',
                })
                .expect(201);

            expect(res.body.deliveryDate).toBe('2025-03-15');
            expect(res.body.schedulingConfirmed).toBe(true);
            expect(natsClient.send).toHaveBeenCalledWith(
                NATS_SUBJECTS.ORDER_SCHEDULE,
                expect.objectContaining({ id: ORDER_ID }),
            );
        });
    });

    // ── 4. Full status progression SCHEDULED → IN_TRANSPORT → DELIVERED ──────────

    describe('PATCH /api/v1/orders/:id/status — Full status chain', () => {
        const chain: OrderStatus[] = [OrderStatus.SCHEDULED, OrderStatus.IN_TRANSPORT, OrderStatus.DELIVERED];

        test.each(chain)('advance to %s → HTTP 200', async (status) => {
            natsClient.send.mockReturnValue(of(makeOrder(status)));

            const res = await http().patch(`/api/v1/orders/${ORDER_ID}/status`).send({ status }).expect(200);

            expect(res.body.status).toBe(status);
        });
    });

    // ── 5. Audit trail ───────────────────────────────────────────────────────────

    describe('GET /api/v1/orders/:id/audit — Full audit trail', () => {
        it('returns all events chronologically with correct action types', async () => {
            natsClient.send.mockReturnValue(of(AUDIT_TRAIL));

            const res = await http().get(`/api/v1/orders/${ORDER_ID}/audit`).expect(200);

            expect(Array.isArray(res.body)).toBe(true);
            expect(res.body).toHaveLength(2);
            expect(res.body[0].actionType).toBe('ORDER_CREATED');
            expect(res.body[0].previousState).toBeNull();
            expect(res.body[1].actionType).toBe('ORDER_STATUS_CHANGED');
            expect(res.body[1].previousState.status).toBe('CREATED');
            expect(res.body[1].newState.status).toBe('PLANNED');
            expect(natsClient.send).toHaveBeenCalledWith('audit.findByOrderId', ORDER_ID);
        });
    });

    // ── 6. Filter orders ─────────────────────────────────────────────────────────

    describe('GET /api/v1/orders — Filtering', () => {
        it('forwards status + customerId query params and returns paginated list', async () => {
            const listResponse = { data: [makeOrder(OrderStatus.DELIVERED)], total: 1 };
            natsClient.send.mockReturnValue(of(listResponse));

            const res = await http()
                .get('/api/v1/orders')
                .query({ status: 'DELIVERED', customerId: CUSTOMER_ID, page: 1, limit: 10 })
                .expect(200);

            expect(res.body.total).toBe(1);
            expect(res.body.data[0].status).toBe(OrderStatus.DELIVERED);

            const [subject, payload] = natsClient.send.mock.calls[0];
            expect(subject).toBe(NATS_SUBJECTS.ORDER_FIND_ALL);
            expect(payload.status).toBe('DELIVERED');
            expect(payload.customerId).toBe(CUSTOMER_ID);
        });

        it('supports filtering by transportationTypeId', async () => {
            natsClient.send.mockReturnValue(of({ data: [], total: 0 }));

            await http().get('/api/v1/orders').query({ transportationTypeId: TRANSPORT_ID }).expect(200);

            const [, payload] = natsClient.send.mock.calls[0];
            expect(payload.transportationTypeId).toBe(TRANSPORT_ID);
        });

        it('supports filtering by date', async () => {
            natsClient.send.mockReturnValue(of({ data: [], total: 0 }));

            await http().get('/api/v1/orders').query({ date: '2025-03-15' }).expect(200);

            const [, payload] = natsClient.send.mock.calls[0];
            expect(payload.date).toBe('2025-03-15');
        });
    });

    // ── 7. Reschedule ─────────────────────────────────────────────────────────────

    describe('PATCH /api/v1/orders/:id/reschedule — Reschedule', () => {
        it('updates delivery date and keeps schedulingConfirmed true', async () => {
            const rescheduled = makeOrder(OrderStatus.SCHEDULED, {
                deliveryDate: '2025-04-01',
                serviceWindowStart: '13:00',
                serviceWindowEnd: '18:00',
                schedulingConfirmed: true,
            });
            natsClient.send.mockReturnValue(of(rescheduled));

            const res = await http()
                .patch(`/api/v1/orders/${ORDER_ID}/reschedule`)
                .send({
                    deliveryDate: '2025-04-01',
                    serviceWindowStart: '13:00',
                    serviceWindowEnd: '18:00',
                })
                .expect(200);

            expect(res.body.deliveryDate).toBe('2025-04-01');
            expect(res.body.schedulingConfirmed).toBe(true);
            expect(natsClient.send).toHaveBeenCalledWith(
                NATS_SUBJECTS.ORDER_RESCHEDULE,
                expect.objectContaining({ id: ORDER_ID }),
            );
        });
    });

    // ── Negative: illegal FSM transition ──────────────────────────────────────────

    describe('Illegal FSM transition — error propagation', () => {
        it('propagates 400 from microservice to HTTP client', async () => {
            const rpcError = {
                statusCode: 400,
                message: 'Invalid status transition: CREATED → DELIVERED',
                error: 'Bad Request',
            };
            natsClient.send.mockReturnValue(throwError(() => rpcError));

            await http().patch(`/api/v1/orders/${ORDER_ID}/status`).send({ status: OrderStatus.DELIVERED }).expect(400);
        });
    });

    // ── Negative: order not found ─────────────────────────────────────────────────

    describe('Order not found', () => {
        it('returns 404 when order does not exist', async () => {
            const rpcError = {
                statusCode: 404,
                message: 'ShippingOrder ghost-id not found',
                error: 'Not Found',
            };
            natsClient.send.mockReturnValue(throwError(() => rpcError));

            await http().get('/api/v1/orders/ghost-id').expect(404);
        });
    });

    // ── Single order detail ───────────────────────────────────────────────────────

    describe('GET /api/v1/orders/:id — Single order detail', () => {
        it('returns full order with items', async () => {
            natsClient.send.mockReturnValue(of(makeOrder(OrderStatus.CREATED)));

            const res = await http().get(`/api/v1/orders/${ORDER_ID}`).expect(200);

            expect(res.body.id).toBe(ORDER_ID);
            expect(Array.isArray(res.body.items)).toBe(true);
            expect(natsClient.send).toHaveBeenCalledWith(NATS_SUBJECTS.ORDER_FIND_ONE, ORDER_ID);
        });
    });
});
