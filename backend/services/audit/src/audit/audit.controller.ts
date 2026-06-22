import { Controller, Logger } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload } from '@nestjs/microservices';
import { AuditEventPayload, NATS_SUBJECTS } from '@shipping/shared';
import { AuditService, FindAuditEventsDto } from './audit.service';

@Controller()
export class AuditController {
    private readonly logger = new Logger(AuditController.name);

    constructor(private readonly auditService: AuditService) {}

    // ── JetStream subscribers — consume audit events published by orders service

    @EventPattern(NATS_SUBJECTS.AUDIT_ORDER_CREATED)
    async onOrderCreated(@Payload() payload: AuditEventPayload) {
        this.logger.log(`[AUDIT] ORDER_CREATED ${payload.affectedEntityId}`);
        await this.auditService.record(payload);
    }

    @EventPattern(NATS_SUBJECTS.AUDIT_ORDER_STATUS_CHANGED)
    async onStatusChanged(@Payload() payload: AuditEventPayload) {
        this.logger.log(
            `[AUDIT] STATUS_CHANGED ${payload.affectedEntityId}: ${
                payload.previousState?.status
            } → ${payload.newState?.status}`,
        );
        await this.auditService.record(payload);
    }

    @EventPattern(NATS_SUBJECTS.AUDIT_ORDER_SCHEDULED)
    async onScheduled(@Payload() payload: AuditEventPayload) {
        this.logger.log(`[AUDIT] SCHEDULED/RESCHEDULED ${payload.affectedEntityId}`);
        await this.auditService.record(payload);
    }

    @EventPattern(NATS_SUBJECTS.AUDIT_ORDER_TRANSPORT_CHANGED)
    async onTransportChanged(@Payload() payload: AuditEventPayload) {
        this.logger.log(`[AUDIT] TRANSPORT_CHANGED ${payload.affectedEntityId}`);
        await this.auditService.record(payload);
    }

    // ── Query patterns — called by API gateway

    @MessagePattern('audit.findAll')
    findAll(@Payload() dto: FindAuditEventsDto) {
        return this.auditService.findAll(dto);
    }

    @MessagePattern('audit.findByOrderId')
    findByOrderId(@Payload() orderId: string) {
        return this.auditService.findByOrderId(orderId);
    }
}
