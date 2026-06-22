/**
 * Unit Test 1: Shipping Order FSM — State Transition Validation
 *
 * Tests the core business rule that only valid status transitions are allowed.
 * Covers the happy path, all illegal transition attempts, and the terminal state.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrdersService } from '../orders.service';
import { Order } from '../orders.entity';
import { OrderItem } from '../order-item.entity';
import { OrderStatus } from '@shipping/shared';

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeOrder(status: OrderStatus): Order {
    return {
        id: 'order-uuid-1234',
        customerId: 'customer-uuid',
        transportationTypeId: 'transport-uuid',
        status,
        schedulingConfirmed: false,
        items: [],
        createdAt: new Date(),
        updatedAt: new Date(),
    } as Order;
}

// ── Mock repositories and NATS client ────────────────────────────────────────

const mockOrderRepo = () => ({
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(),
});

const mockOrderItemRepo = () => ({
    create: jest.fn(),
});

const mockNatsClient = {
    send: jest.fn(),
    emit: jest.fn(),
};

// ─────────────────────────────────────────────────────────────────────────────

describe('OrdersService — FSM State Transitions', () => {
    let service: OrdersService;
    let orderRepo: ReturnType<typeof mockOrderRepo>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                OrdersService,
                { provide: getRepositoryToken(Order), useFactory: mockOrderRepo },
                { provide: getRepositoryToken(OrderItem), useFactory: mockOrderItemRepo },
                { provide: 'NATS_CLIENT', useValue: mockNatsClient },
            ],
        }).compile();

        service = module.get<OrdersService>(OrdersService);
        orderRepo = module.get(getRepositoryToken(Order));

        // Default: emit audit events silently
        mockNatsClient.emit.mockReturnValue(undefined);
    });

    afterEach(() => jest.clearAllMocks());

    // ── Happy path ────────────────────────────────────────────────────────────

    describe('Valid transitions — main flux', () => {
        const chain: [OrderStatus, OrderStatus][] = [
            [OrderStatus.CREATED, OrderStatus.PLANNED],
            [OrderStatus.PLANNED, OrderStatus.SCHEDULED],
            [OrderStatus.SCHEDULED, OrderStatus.IN_TRANSPORT],
            [OrderStatus.IN_TRANSPORT, OrderStatus.DELIVERED],
        ];

        test.each(chain)('%s → %s should succeed', async (from, to) => {
            const order = makeOrder(from);
            orderRepo.findOne.mockResolvedValue(order);
            orderRepo.save.mockImplementation(async (o) => ({ ...o, status: to }));

            const result = await service.updateStatus(order.id, { status: to });

            expect(result.status).toBe(to);
            expect(orderRepo.save).toHaveBeenCalledTimes(1);
            expect(mockNatsClient.emit).toHaveBeenCalledTimes(1);

            // Audit payload must carry both states
            const auditPayload = mockNatsClient.emit.mock.calls[0][1];
            expect(auditPayload.previousState.status).toBe(from);
            expect(auditPayload.newState.status).toBe(to);
        });
    });

    // ── Illegal backward transitions ──────────────────────────────────────────

    describe('Illegal backward transitions', () => {
        const illegalBack: [OrderStatus, OrderStatus][] = [
            [OrderStatus.PLANNED, OrderStatus.CREATED],
            [OrderStatus.SCHEDULED, OrderStatus.PLANNED],
            [OrderStatus.IN_TRANSPORT, OrderStatus.SCHEDULED],
            [OrderStatus.DELIVERED, OrderStatus.IN_TRANSPORT],
        ];

        test.each(illegalBack)('%s → %s (backward) should throw BadRequestException', async (from, to) => {
            orderRepo.findOne.mockResolvedValue(makeOrder(from));

            await expect(service.updateStatus('order-uuid-1234', { status: to })).rejects.toThrow(BadRequestException);

            expect(orderRepo.save).not.toHaveBeenCalled();
            expect(mockNatsClient.emit).not.toHaveBeenCalled();
        });
    });

    // ── Illegal skip transitions ──────────────────────────────────────────────

    describe('Illegal skip transitions', () => {
        const illegalSkips: [OrderStatus, OrderStatus][] = [
            [OrderStatus.CREATED, OrderStatus.SCHEDULED],
            [OrderStatus.CREATED, OrderStatus.IN_TRANSPORT],
            [OrderStatus.CREATED, OrderStatus.DELIVERED],
            [OrderStatus.PLANNED, OrderStatus.IN_TRANSPORT],
            [OrderStatus.PLANNED, OrderStatus.DELIVERED],
            [OrderStatus.SCHEDULED, OrderStatus.DELIVERED],
        ];

        test.each(illegalSkips)('%s → %s (skip) should throw BadRequestException', async (from, to) => {
            orderRepo.findOne.mockResolvedValue(makeOrder(from));

            await expect(service.updateStatus('order-uuid-1234', { status: to })).rejects.toThrow(BadRequestException);

            expect(orderRepo.save).not.toHaveBeenCalled();
        });
    });

    // ── Terminal state ────────────────────────────────────────────────────────

    describe('Terminal state — DELIVERED', () => {
        test('any transition from DELIVERED should throw BadRequestException', async () => {
            orderRepo.findOne.mockResolvedValue(makeOrder(OrderStatus.DELIVERED));

            for (const target of Object.values(OrderStatus)) {
                await expect(
                    service.updateStatus('order-uuid-1234', { status: target as OrderStatus }),
                ).rejects.toThrow(BadRequestException);
            }
        });
    });

    // ── Non-existent order ────────────────────────────────────────────────────

    test('updating status of non-existent order should throw NotFoundException', async () => {
        orderRepo.findOne.mockResolvedValue(null);

        await expect(service.updateStatus('ghost-id', { status: OrderStatus.PLANNED })).rejects.toThrow(
            NotFoundException,
        );
    });
});
