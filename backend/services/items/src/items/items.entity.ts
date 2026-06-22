import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('items')
export class Item {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index({ unique: true })
    @Column({ length: 50 })
    sku: string;

    @Column({ length: 200 })
    name: string;

    @Column({ length: 500, nullable: true })
    description?: string;

    /** Category for grouping, e.g. ELECTRONICS, FOOD, AUTOMOTIVE */
    @Column({ length: 80, nullable: true })
    category?: string;

    @Column({ type: 'numeric', precision: 10, scale: 3, nullable: true })
    weightKg?: number;

    @Column({ type: 'numeric', precision: 10, scale: 3, nullable: true })
    volumeM3?: number;

    @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
    unitValue?: number;

    @Column({ default: true })
    active: boolean;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
