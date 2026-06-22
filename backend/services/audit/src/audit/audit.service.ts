import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditEvent } from './audit-event.entity';
import { AuditActionType, AuditEventPayload } from '@shipping/shared';

export interface FindAuditEventsDto {
    affectedEntityId?: string;
    affectedEntity?: string;
    actionType?: AuditActionType;
    from?: string; // ISO date
    to?: string; // ISO date
    page?: number;
    limit?: number;
}

@Injectable()
export class AuditService {
    private readonly logger = new Logger(AuditService.name);

    constructor(
        @InjectRepository(AuditEvent)
        private readonly repo: Repository<AuditEvent>,
    ) {}

    async record(payload: AuditEventPayload): Promise<AuditEvent> {
        try {
            const event = this.repo.create({
                occurredAt: new Date(payload.occurredAt),
                actionType: payload.actionType,
                affectedEntity: payload.affectedEntity,
                affectedEntityId: payload.affectedEntityId,
                previousState: payload.previousState,
                newState: payload.newState,
                metadata: payload.metadata,
            });
            return await this.repo.save(event);
        } catch (err) {
            this.logger.error('Failed to persist audit event', err);
            throw err;
        }
    }

    async findAll(dto: FindAuditEventsDto): Promise<{ data: AuditEvent[]; total: number }> {
        const qb = this.repo.createQueryBuilder('e').orderBy('e.occurredAt', 'DESC');

        if (dto.affectedEntityId) qb.andWhere('e.affectedEntityId = :id', { id: dto.affectedEntityId });
        if (dto.affectedEntity) qb.andWhere('e.affectedEntity = :entity', { entity: dto.affectedEntity });
        if (dto.actionType) qb.andWhere('e.actionType = :action', { action: dto.actionType });
        if (dto.from && dto.to) {
            qb.andWhere('e.occurredAt BETWEEN :from AND :to', {
                from: new Date(dto.from),
                to: new Date(dto.to),
            });
        } else if (dto.from) {
            qb.andWhere('e.occurredAt >= :from', { from: new Date(dto.from) });
        } else if (dto.to) {
            qb.andWhere('e.occurredAt <= :to', { to: new Date(dto.to) });
        }

        const page = dto.page ?? 1;
        const limit = dto.limit ?? 50;
        qb.take(limit).skip((page - 1) * limit);

        const [data, total] = await qb.getManyAndCount();
        return { data, total };
    }

    async findByOrderId(orderId: string): Promise<AuditEvent[]> {
        return this.repo.find({
            where: { affectedEntityId: orderId, affectedEntity: 'ShippingOrder' },
            order: { occurredAt: 'ASC' },
        });
    }
}
