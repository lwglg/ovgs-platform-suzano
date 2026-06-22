/**
 * Integration Test: Full Shipping Order Lifecycle
 *
 * Tests the complete order lifecycle end-to-end through the API Gateway HTTP
 * layer, with the NATS client mocked at the module boundary. This validates:
 *
 *  1. POST /orders                                 → create order (CREATED)
 *  2. PATCH /orders/:id/status                     → advance to PLANNED
 *  3. POST /orders/:id/schedule                    → set delivery date + service window
 *  4. PATCH /orders/:id/status                     → advance to SCHEDULED
 *  5. PATCH /orders/:id/status                     → advance to IN_TRANSPORT
 *  6. PATCH /orders/:id/status                     → advance to DELIVERED
 *  7. GET  /orders/:id/audit                       → verify audit trail returned
 *  8. GET  /orders?status=DELIVERED&customerId=... → filter works
 *
 * Also tests negative cases:
 *  - 400 on illegal FSM transition
 *  - 404 on unknown order ID
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { APP_FILTER } from '@nestjs/core';
import * as request from 'supertest';
import { of, throwError } from 'rxjs';

import { CustomersController } from '@shipping/gateway/customers/customers.controller';
import { TransportationController } from '@shipping/gateway/transportation/transportation.controller';
import { ItemsController } from '@shipping/gateway/items/items.controller';
import { OrdersController } from '@shipping/gateway/orders/orders.controller';
import { AuditController } from '@shipping/gateway/audit/audit.controller';
import { AllExceptionsFilter } from '@shipping/gateway/common/rpc-exception.filter';
import { NATS_SUBJECTS, OrderStatus } from '@shipping/shared';

// ── Fixtures ─────────────────────────────────────────────────────────────────

const ORDER_ID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const CUSTOMER_ID = 'c1000000-0000-0000-0000-000000000001';
const TRANSPORT_ID = 't2000000-0000-0000-0000-000000000002';
const ITEM_ID = 'a3000000-0000-0000-0000-000000000003';

function makeOrderResponse(status: OrderStatus, extra: Record<string, unknown> = {}) {
    return {
        id: ORDER_ID,
        customerId: CUSTOMER_ID,
        transportationTypeId: TRANSPORT_ID,
        status,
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
    let natsClient: jest.Mocked<Partial<ClientProxy>>;

    beforeAll(async () => {
        natsClient = {
            send: jest.fn(),
            emit: jest.fn(),
        };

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

    // ── 1. Create order ───────────────────────────────────────────────────────

    describe('POST /api/v1/orders — Create order', () => {
        it('should return 201 with CREATED status', async () => {
            natsClient.send!.mockReturnValue(of(makeOrderResponse(OrderStatus.CREATED)));

            const res = await request(app.getHttpServer())
                .post('/api/v1/orders')
                .send({
                    customerId: CUSTOMER_ID,
                    transportationTypeId: TRANSPORT_ID,
                    items: [{ itemId: ITEM_ID, quantity: 1 }],
                })
                .expect(201);

            expect(res.body.id).toBe(ORDER_ID);
            expect(res.body.status).toBe(OrderStatus.CREATED);
            expect(natsClient.send).toHaveBeenCalledWith(NATS_SUBJECTS.ORDER_CREATE, expect.any(Object));
        });
    });

    // ── 2. Advance CREATED → PLANNED ─────────────────────────────────────────

    describe('PATCH /api/v1/orders/:id/status — Advance to PLANNED', () => {
        it('should return updated order with PLANNED status', async () => {
            natsClient.send!.mockReturnValue(of(makeOrderResponse(OrderStatus.PLANNED)));

            const res = await request(app.getHttpServer())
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

    // ── 3. Schedule delivery ──────────────────────────────────────────────────

    describe('POST /api/v1/orders/:id/schedule — Set delivery schedule', () => {
        it('should persist delivery date and service window', async () => {
            const scheduledOrder = makeOrderResponse(OrderStatus.PLANNED, {
                deliveryDate: '2025-03-15',
                serviceWindowStart: '08:00',
                serviceWindowEnd: '12:00',
                schedulingConfirmed: true,
            });
            natsClient.send!.mockReturnValue(of(scheduledOrder));

            const res = await request(app.getHttpServer())
                .post(`/api/v1/orders/${ORDER_ID}/schedule`)
                .send({
                    deliveryDate: '2025-03-15',
                    serviceWindowStart: '08:00',
                    serviceWindowEnd: '12:00',
                })
                .expect(201);

            expect(res.body.deliveryDate).toBe('2025-03-15');
            expect(res.body.schedulingConfirmed).toBe(true);
        });
    });

    // ── 4–6. Advance through remaining states ────────────────────────────────

    describe('PATCH /api/v1/orders/:id/status — Full status progression', () => {
        const progression: [OrderStatus, number][] = [
            [OrderStatus.SCHEDULED, 200],
            [OrderStatus.IN_TRANSPORT, 200],
            [OrderStatus.DELIVERED, 200],
        ];

        test.each(progression)('advance to %s → HTTP %d', async (status, expectedCode) => {
            natsClient.send!.mockReturnValue(of(makeOrderResponse(status)));

            const res = await request(app.getHttpServer())
                .patch(`/api/v1/orders/${ORDER_ID}/status`)
                .send({ status })
                .expect(expectedCode);

            expect(res.body.status).toBe(status);
        });
    });

    // ── 7. Audit trail ────────────────────────────────────────────────────────

    describe('GET /api/v1/orders/:id/audit — Retrieve audit trail', () => {
        it('should return all audit events for the order in chronological order', async () => {
            natsClient.send!.mockReturnValue(of(AUDIT_TRAIL));

            const res = await request(app.getHttpServer()).get(`/api/v1/orders/${ORDER_ID}/audit`).expect(200);

            expect(Array.isArray(res.body)).toBe(true);
            expect(res.body).toHaveLength(2);
            expect(res.body[0].actionType).toBe('ORDER_CREATED');
            expect(res.body[1].actionType).toBe('ORDER_STATUS_CHANGED');
            expect(res.body[1].previousState.status).toBe('CREATED');
            expect(res.body[1].newState.status).toBe('PLANNED');

            expect(natsClient.send).toHaveBeenCalledWith('audit.findByOrderId', ORDER_ID);
        });
    });

    // ── 8. Filter orders ──────────────────────────────────────────────────────

    describe('GET /api/v1/orders — Filter by status and customerId', () => {
        it('should forward query params to orders microservice', async () => {
            const listResponse = { data: [makeOrderResponse(OrderStatus.DELIVERED)], total: 1 };
            natsClient.send!.mockReturnValue(of(listResponse));

            const res = await request(app.getHttpServer())
                .get('/api/v1/orders')
                .query({ status: 'DELIVERED', customerId: CUSTOMER_ID, page: 1, limit: 10 })
                .expect(200);

            expect(res.body.total).toBe(1);
            expect(res.body.data[0].status).toBe(OrderStatus.DELIVERED);

            const sentPayload = (natsClient.send as jest.Mock).mock.calls[0][1];
            expect(sentPayload.status).toBe('DELIVERED');
            expect(sentPayload.customerId).toBe(CUSTOMER_ID);
        });
    });

    // ── Negative: illegal FSM transition (microservice rejects) ───────────────

    describe('Illegal FSM transition — 400 from microservice', () => {
        it('should propagate 400 error from orders service to HTTP client', async () => {
            const rpcError = { statusCode: 400, message: 'Invalid status transition: CREATED → DELIVERED' };
            natsClient.send!.mockReturnValue(throwError(() => rpcError));

            await request(app.getHttpServer())
                .patch(`/api/v1/orders/${ORDER_ID}/status`)
                .send({ status: OrderStatus.DELIVERED })
                .expect(400);
        });
    });

    // ── Negative: order not found ─────────────────────────────────────────────

    describe('Order not found — 404 from microservice', () => {
        it('should return 404 when order does not exist', async () => {
            const rpcError = { statusCode: 404, message: 'ShippingOrder ghost-id not found' };
            natsClient.send!.mockReturnValue(throwError(() => rpcError));

            await request(app.getHttpServer()).get('/api/v1/orders/ghost-id').expect(404);
        });
    });

    // ── Reschedule ────────────────────────────────────────────────────────────

    describe('PATCH /api/v1/orders/:id/reschedule — Reschedule an order', () => {
        it('should update delivery date and keep schedulingConfirmed = true', async () => {
            const rescheduled = makeOrderResponse(OrderStatus.SCHEDULED, {
                deliveryDate: '2025-04-01',
                serviceWindowStart: '13:00',
                serviceWindowEnd: '18:00',
                schedulingConfirmed: true,
            });
            natsClient.send!.mockReturnValue(of(rescheduled));

            const res = await request(app.getHttpServer())
                .patch(`/api/v1/orders/${ORDER_ID}/reschedule`)
                .send({ deliveryDate: '2025-04-01', serviceWindowStart: '13:00', serviceWindowEnd: '18:00' })
                .expect(200);

            expect(res.body.deliveryDate).toBe('2025-04-01');
            expect(res.body.schedulingConfirmed).toBe(true);
            expect(natsClient.send).toHaveBeenCalledWith(
                NATS_SUBJECTS.ORDER_RESCHEDULE,
                expect.objectContaining({ id: ORDER_ID }),
            );
        });
    });
});
