import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('transportation_types')
export class TransportationType {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    /** e.g. CAMINHAO, CARRETA, BITRUCK, VAN, MOTO */
    @Column({ unique: true, length: 50 })
    code: string;

    @Column({ length: 200 })
    description: string;

    /** Maximum weight capacity in kg */
    @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true })
    maxWeightKg?: number;

    /** Maximum volume capacity in m³ */
    @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true })
    maxVolumeM3?: number;

    @Column({ default: true })
    active: boolean;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
