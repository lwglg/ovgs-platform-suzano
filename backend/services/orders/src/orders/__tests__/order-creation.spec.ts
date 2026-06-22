/**
 * Unit Test 2: Order Creation — Business Rule Enforcement
 *
 * Tests the full create() flow including:
 *  - Transport type authorization check (via NATS call to customers service)
 *  - Item existence validation (via NATS call to items service)
 *  - Successful order assembly with snapshot data
 *  - Audit event emission on success
 *  - Proper rejection when authorization fails
 *  - Proper rejection when items are not found
 */

import { validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { of } from 'rxjs';
import { OrdersService } from '../orders.service';
import { Order } from '../orders.entity';
import { OrderItem } from '../order-item.entity';
import { AuditActionType, NATS_SUBJECTS, OrderStatus } from '@shipping/shared';
import { CreateOrderDto } from '../orders.dto';

// ── Fixtures ─────────────────────────────────────────────────────────────────

const CUSTOMER_ID = 'cust-11111111-1111-1111-1111-111111111111';
const TRANSPORT_ID = 'tran-22222222-2222-2222-2222-222222222222';
const ITEM_A_ID = 'item-33333333-3333-3333-3333-333333333333';
const ITEM_B_ID = 'item-44444444-4444-4444-4444-444444444444';

const ITEM_A = { id: ITEM_A_ID, sku: 'ELET-001', name: 'Televisão 55" 4K', unitValue: 3200 };
const ITEM_B = { id: ITEM_B_ID, sku: 'MOV-001', name: 'Sofá 3 Lugares', unitValue: 2800 };

const VALID_DTO: CreateOrderDto = {
    customerId: CUSTOMER_ID,
    transportationTypeId: TRANSPORT_ID,
    items: [
        { itemId: ITEM_A_ID, quantity: 2 },
        { itemId: ITEM_B_ID, quantity: 1 },
    ],
    notes: 'Handle with care',
};

// ── Mocks ─────────────────────────────────────────────────────────────────────

const savedOrder: Partial<Order> = {
    id: 'order-99999999',
    customerId: CUSTOMER_ID,
    transportationTypeId: TRANSPORT_ID,
    status: OrderStatus.CREATED,
    notes: VALID_DTO.notes,
    items: [
        {
            id: 'oi-1',
            itemId: ITEM_A_ID,
            sku: ITEM_A.sku,
            name: ITEM_A.name,
            quantity: 2,
            unitValue: 3200,
        } as OrderItem,
        {
            id: 'oi-2',
            itemId: ITEM_B_ID,
            sku: ITEM_B.sku,
            name: ITEM_B.name,
            quantity: 1,
            unitValue: 2800,
        } as OrderItem,
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
};

// ─────────────────────────────────────────────────────────────────────────────

describe('OrdersService — Order Creation', () => {
    let service: OrdersService;
    let orderRepo: any;
    let orderItemRepo: any;
    let natsClient: any;

    beforeEach(async () => {
        orderRepo = {
            create: jest.fn().mockImplementation((data) => data),
            save: jest.fn().mockResolvedValue(savedOrder),
            findOne: jest.fn(),
            createQueryBuilder: jest.fn(),
        };

        orderItemRepo = {
            create: jest.fn().mockImplementation((data) => data),
        };

        natsClient = {
            send: jest.fn(),
            emit: jest.fn().mockReturnValue(undefined),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                OrdersService,
                { provide: getRepositoryToken(Order), useValue: orderRepo },
                { provide: getRepositoryToken(OrderItem), useValue: orderItemRepo },
                { provide: 'NATS_CLIENT', useValue: natsClient },
            ],
        }).compile();

        service = module.get<OrdersService>(OrdersService);
    });

    afterEach(() => jest.clearAllMocks());

    // ── Happy path ────────────────────────────────────────────────────────────

    describe('Successful order creation', () => {
        beforeEach(() => {
            // Customer service authorizes the transport type
            natsClient.send
                .mockImplementationOnce(() => of(true)) // isTransportAuthorized
                .mockImplementationOnce(() => of([ITEM_A, ITEM_B])); // findByIds
        });

        it('should create an order with CREATED status', async () => {
            const result = await service.create(VALID_DTO);

            expect(result.status).toBe(OrderStatus.CREATED);
            expect(result.customerId).toBe(CUSTOMER_ID);
            expect(result.transportationTypeId).toBe(TRANSPORT_ID);
        });

        it('should call customer service to check transport authorization', async () => {
            await service.create(VALID_DTO);

            expect(natsClient.send).toHaveBeenCalledWith('shipping.customer.isTransportAuthorized', {
                customerId: CUSTOMER_ID,
                transportTypeId: TRANSPORT_ID,
            });
        });

        it('should call items service to validate all item IDs', async () => {
            await service.create(VALID_DTO);

            expect(natsClient.send).toHaveBeenCalledWith('shipping.item.findByIds', [ITEM_A_ID, ITEM_B_ID]);
        });

        it('should create order items with snapshot data (sku, name, unitValue)', async () => {
            await service.create(VALID_DTO);

            expect(orderItemRepo.create).toHaveBeenCalledWith(
                expect.objectContaining({ sku: ITEM_A.sku, quantity: 2, unitValue: 3200 }),
            );
            expect(orderItemRepo.create).toHaveBeenCalledWith(
                expect.objectContaining({ sku: ITEM_B.sku, quantity: 1, unitValue: 2800 }),
            );
        });

        it('should emit an ORDER_CREATED audit event', async () => {
            await service.create(VALID_DTO);

            expect(natsClient.emit).toHaveBeenCalledTimes(1);
            expect(natsClient.emit).toHaveBeenCalledWith(
                NATS_SUBJECTS.AUDIT_ORDER_CREATED,
                expect.objectContaining({
                    actionType: AuditActionType.ORDER_CREATED,
                    affectedEntity: 'Order',
                    affectedEntityId: savedOrder.id,
                }),
            );
        });

        it('audit event should NOT include previousState on creation', async () => {
            await service.create(VALID_DTO);

            const [, auditPayload] = natsClient.emit.mock.calls[0];
            expect(auditPayload.previousState).toBeUndefined();
        });
    });

    // ── Authorization failure ─────────────────────────────────────────────────

    describe('Transport type not authorized for customer', () => {
        beforeEach(() => {
            natsClient.send.mockImplementationOnce(() => of(false)); // NOT authorized
        });

        it('should throw BadRequestException', async () => {
            await expect(service.create(VALID_DTO)).rejects.toThrow(BadRequestException);
        });

        it('should NOT persist any order', async () => {
            await expect(service.create(VALID_DTO)).rejects.toThrow();
            expect(orderRepo.save).not.toHaveBeenCalled();
        });

        it('should NOT emit any audit event', async () => {
            await expect(service.create(VALID_DTO)).rejects.toThrow();
            expect(natsClient.emit).not.toHaveBeenCalled();
        });
    });

    // ── Missing items ─────────────────────────────────────────────────────────

    describe('One or more items not found in DB', () => {
        beforeEach(() => {
            natsClient.send
                .mockImplementationOnce(() => of(true)) // isTransportAuthorized
                .mockImplementationOnce(() => of([ITEM_A])); // findByIds — only 1 of 2 found
        });

        it('should throw NotFoundException listing the missing item ID', async () => {
            await expect(service.create(VALID_DTO)).rejects.toThrow(NotFoundException);
        });

        it('should NOT persist any order', async () => {
            await expect(service.create(VALID_DTO)).rejects.toThrow();
            expect(orderRepo.save).not.toHaveBeenCalled();
        });
    });

    // ── Empty items list ──────────────────────────────────────────────────────

    it('DTO with no items should fail validation before reaching service', () => {
        // The DTO class uses @ArrayMinSize(1) — this is caught by the validation pipe
        // at the transport layer. Here we verify the constraint is declared correctly.
        const dto = { ...VALID_DTO, items: [] };
        // Simulate what the validation pipe does
        const instance = plainToInstance(CreateOrderDto, dto);
        const errors = validateSync(instance);
        const itemsErrors = errors.find((e: any) => e.property === 'items');
        expect(itemsErrors).toBeDefined();
    });
});
