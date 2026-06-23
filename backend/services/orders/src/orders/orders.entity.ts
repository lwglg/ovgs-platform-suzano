import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { OrderStatus } from '@shipping/shared';
import { OrderItem } from './order-item.entity';

@Entity('shipping_orders')
export class Order {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    /** Reference to Customer (external service, stored as UUID) */
    @Column('uuid')
    customerId: string;

    /** Reference to TransportationType (external service) */
    @Column('uuid')
    transportationTypeId: string;

    @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.CREATED })
    status: OrderStatus;

    // ── Scheduling fields ─────────────────────────────────────────────────────

    @Column({ type: 'date', nullable: true })
    deliveryDate?: Date;

    /** Service window start — e.g. 08:00 */
    @Column({ length: 5, nullable: true })
    serviceWindowStart?: string;

    /** Service window end — e.g. 17:00 */
    @Column({ length: 5, nullable: true })
    serviceWindowEnd?: string;

    @Column({ default: false })
    schedulingConfirmed: boolean;

    // ── Metadata ──────────────────────────────────────────────────────────────

    @Column({ length: 500, nullable: true })
    notes?: string;

    @OneToMany(() => OrderItem, (item) => item.order, { cascade: true, eager: true })
    items: OrderItem[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
