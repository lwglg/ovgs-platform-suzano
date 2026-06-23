import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Order } from './orders.entity';

@Entity('order_items')
export class OrderItem {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'order_id' })
    order: Order;

    /** Item id (reference to items service) */
    @Column('uuid')
    itemId: string;

    @Column({ length: 50 })
    sku: string;

    @Column({ length: 200 })
    name: string;

    @Column({ type: 'int', default: 1 })
    quantity: number;

    @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
    unitValue?: number;
}
