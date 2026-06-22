import {
    Column,
    CreateDateColumn,
    Entity,
    JoinTable,
    ManyToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { TransportAuthorization } from '../transport-authorizations/transport-authorization.entity';

@Entity('customers')
export class Customer {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ length: 150 })
    name: string;

    @Column({ unique: true, length: 20 })
    document: string; // CPF or CNPJ

    @Column({ length: 200, nullable: true })
    address?: string;

    @Column({ length: 100, nullable: true })
    email?: string;

    @Column({ length: 20, nullable: true })
    phone?: string;

    @Column({ default: true })
    active: boolean;

    /** Transportation types this customer is authorized to use */
    @ManyToMany(() => TransportAuthorization, { cascade: true, eager: true })
    @JoinTable({
        name: 'customer_transport_authorizations',
        joinColumn: { name: 'customer_id' },
        inverseJoinColumn: { name: 'transport_type_id' },
    })
    authorizedTransportTypes: TransportAuthorization[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
