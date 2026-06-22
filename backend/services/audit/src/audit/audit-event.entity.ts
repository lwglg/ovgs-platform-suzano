import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { AuditActionType } from '@shipping/shared';

@Entity('audit_events')
export class AuditEvent {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    /** When the business event actually occurred */
    @Index()
    @Column({ type: 'timestamptz' })
    occurredAt: Date;

    @Index()
    @Column({ type: 'enum', enum: AuditActionType })
    actionType: AuditActionType;

    /** Entity class name, e.g. ShippingOrder */
    @Index()
    @Column({ length: 80 })
    affectedEntity: string;

    /** PK of the affected entity row */
    @Index()
    @Column('uuid')
    affectedEntityId: string;

    /** JSON snapshot of state before the change (nullable on creation events) */
    @Column({ type: 'jsonb', nullable: true })
    previousState?: Record<string, unknown>;

    /** JSON snapshot of state after the change */
    @Column({ type: 'jsonb', nullable: true })
    newState?: Record<string, unknown>;

    /** Any extra contextual data */
    @Column({ type: 'jsonb', nullable: true })
    metadata?: Record<string, unknown>;

    /** When this record was persisted to the audit DB */
    @CreateDateColumn()
    recordedAt: Date;
}
