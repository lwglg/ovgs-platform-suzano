import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Local read-model for transportation types, kept in sync via events.
 * The authoritative source lives in the transportation microservice.
 */
@Entity('transport_types_ref')
export class TransportAuthorization {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ unique: true, length: 50 })
    code: string; // e.g. CAMINHAO, CARRETA, BITRUCK

    @Column({ length: 150 })
    description: string;
}
