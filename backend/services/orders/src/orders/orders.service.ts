import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsRelations, Repository } from 'typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { AuditActionType, AuditEventPayload, NATS_SUBJECTS, OrderStatus, isValidTransition } from '@shipping/shared';
import { Order } from './orders.entity';
import { OrderItem } from './order-item.entity';
import { CreateOrderDto, FindOrdersDto, ScheduleOrderDto, UpdateOrderStatusDto } from './orders.dto';

@Injectable()
export class OrdersService {
    constructor(
        @InjectRepository(Order)
        private readonly orderRepo: Repository<Order>,

        @InjectRepository(OrderItem)
        private readonly orderItemRepo: Repository<OrderItem>,

        @Inject('NATS_CLIENT')
        private readonly natsClient: ClientProxy,
    ) {}

    // ── Create ─────────────────────────────────────────────────────────────────

    async create(dto: CreateOrderDto): Promise<Order> {
        // 1. Verify transport type is authorized for this customer
        const isAuthorized = await firstValueFrom(
            this.natsClient.send<boolean>('shipping.customer.isTransportAuthorized', {
                customerId: dto.customerId,
                transportTypeId: dto.transportationTypeId,
            }),
        );

        if (!isAuthorized) {
            throw new BadRequestException(
                `Transportation type ${dto.transportationTypeId} is not authorized for customer ${dto.customerId}`,
            );
        }

        // 2. Validate items exist
        const itemIds = dto.items.map((i) => i.itemId);
        const existingItems = await firstValueFrom(
            this.natsClient.send<Array<{ id: string; sku: string; name: string; unitValue?: number }>>(
                'shipping.item.findByIds',
                itemIds,
            ),
        );

        if (existingItems.length !== itemIds.length) {
            const foundIds = existingItems.map((i) => i.id);
            const missing = itemIds.filter((id) => !foundIds.includes(id));
            throw new NotFoundException(`Items not found: ${missing.join(', ')}`);
        }

        // 3. Create order
        const order = this.orderRepo.create({
            customerId: dto.customerId,
            transportationTypeId: dto.transportationTypeId,
            status: OrderStatus.CREATED,
            notes: dto.notes,
        });

        order.items = dto.items.map((itemInput) => {
            const ref = existingItems.find((e) => e.id === itemInput.itemId)!;
            return this.orderItemRepo.create({
                itemId: ref.id,
                sku: ref.sku,
                name: ref.name,
                quantity: itemInput.quantity,
                unitValue: ref.unitValue,
            });
        });

        const saved = await this.orderRepo.save(order);

        // 4. Emit audit event
        this.emitAuditEvent(
            {
                occurredAt: new Date().toISOString(),
                actionType: AuditActionType.ORDER_CREATED,
                affectedEntity: 'Order',
                affectedEntityId: saved.id,
                newState: { status: saved.status, customerId: saved.customerId },
            },
            NATS_SUBJECTS.AUDIT_ORDER_CREATED,
        );

        return saved;
    }

    // ── Update Status (FSM) ────────────────────────────────────────────────────

    async updateStatus(id: string, dto: UpdateOrderStatusDto): Promise<Order> {
        const order = await this.findOneOrFail(id);
        const previousStatus = order.status;

        if (!isValidTransition(order.status, dto.status)) {
            throw new BadRequestException(
                `Invalid status transition: ${order.status} → ${dto.status}. ` +
                    `Allowed next states: ${
                        Object.values(OrderStatus)
                            .filter((s) => isValidTransition(order.status, s as OrderStatus))
                            .join(', ') || 'none'
                    }`,
            );
        }

        order.status = dto.status;
        const saved = await this.orderRepo.save(order);

        this.emitAuditEvent(
            {
                occurredAt: new Date().toISOString(),
                actionType: AuditActionType.ORDER_STATUS_CHANGED,
                affectedEntity: 'Order',
                affectedEntityId: saved.id,
                previousState: { status: previousStatus },
                newState: { status: saved.status },
            },
            NATS_SUBJECTS.AUDIT_ORDER_STATUS_CHANGED,
        );

        return saved;
    }

    // ── Schedule ───────────────────────────────────────────────────────────────

    async schedule(id: string, dto: ScheduleOrderDto): Promise<Order> {
        const order = await this.findOneOrFail(id);

        const previousState = {
            deliveryDate: order.deliveryDate,
            serviceWindowStart: order.serviceWindowStart,
            serviceWindowEnd: order.serviceWindowEnd,
            schedulingConfirmed: order.schedulingConfirmed,
        };

        const isReschedule = !!order.deliveryDate;

        order.deliveryDate = new Date(dto.deliveryDate);
        if (dto.serviceWindowStart) order.serviceWindowStart = dto.serviceWindowStart;
        if (dto.serviceWindowEnd) order.serviceWindowEnd = dto.serviceWindowEnd;
        order.schedulingConfirmed = true;

        const saved = await this.orderRepo.save(order);

        const subject = isReschedule
            ? NATS_SUBJECTS.AUDIT_ORDER_SCHEDULED // reuse subject, action type differentiates
            : NATS_SUBJECTS.AUDIT_ORDER_SCHEDULED;

        this.emitAuditEvent(
            {
                occurredAt: new Date().toISOString(),
                actionType: isReschedule ? AuditActionType.ORDER_RESCHEDULED : AuditActionType.ORDER_SCHEDULED,
                affectedEntity: 'Order',
                affectedEntityId: saved.id,
                previousState,
                newState: {
                    deliveryDate: saved.deliveryDate,
                    serviceWindowStart: saved.serviceWindowStart,
                    serviceWindowEnd: saved.serviceWindowEnd,
                    schedulingConfirmed: saved.schedulingConfirmed,
                },
            },
            subject,
        );

        return saved;
    }

    // ── Queries ────────────────────────────────────────────────────────────────

    async findAll(dto: FindOrdersDto): Promise<{ data: Order[]; total: number }> {
        const qb = this.orderRepo
            .createQueryBuilder('o')
            .leftJoinAndSelect('o.items', 'items')
            .orderBy('o.createdAt', 'DESC');

        if (dto.status) qb.andWhere('o.status = :status', { status: dto.status });
        if (dto.customerId) qb.andWhere('o.customerId = :customerId', { customerId: dto.customerId });
        if (dto.transportationTypeId) qb.andWhere('o.transportationTypeId = :tid', { tid: dto.transportationTypeId });
        if (dto.date) {
            const start = new Date(dto.date);
            start.setHours(0, 0, 0, 0);
            const end = new Date(dto.date);
            end.setHours(23, 59, 59, 999);
            qb.andWhere('o.createdAt BETWEEN :start AND :end', { start, end });
        }

        const page = dto.page ?? 1;
        const limit = dto.limit ?? 20;
        qb.take(limit).skip((page - 1) * limit);

        const [data, total] = await qb.getManyAndCount();
        return { data, total };
    }

    async findOne(id: string): Promise<Order> {
        return this.findOneOrFail(id);
    }

    // ── Internals ──────────────────────────────────────────────────────────────

    private async findOneOrFail(id: string): Promise<Order> {
        const order = await this.orderRepo.findOne({
            where: { id },
            relations: ['items'] as FindOptionsRelations<Order>,
        });
        if (!order) throw new NotFoundException(`Order ${id} not found`);
        return order;
    }

    private emitAuditEvent(payload: AuditEventPayload, subject: string): void {
        // Fire-and-forget; audit service is eventual
        this.natsClient.emit(subject, payload);
    }
}
