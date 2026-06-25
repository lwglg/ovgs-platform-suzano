import { BadRequestException, Logger, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';

import { Customer } from './customers.entity';
import { CreateCustomerDto, FindCustomersDto, UpdateCustomerDto } from './customers.dto';
import { TransportAuthorization } from '../transport-authorizations/transport-authorization.entity';

@Injectable()
export class CustomersService {
    constructor(
        @InjectRepository(Customer)
        private readonly customerRepo: Repository<Customer>,
        @InjectRepository(TransportAuthorization)
        private readonly transportRefRepo: Repository<TransportAuthorization>,
    ) {}

    private logger: Logger = new Logger(CustomersService.name);

    async create(dto: CreateCustomerDto): Promise<Customer> {
        const existing = await this.customerRepo.findOne({ where: { document: dto.document } });

        if (existing) {
            throw new BadRequestException(`Customer with document ${dto.document} already exists`);
        }

        const authorizedTypes = dto.authorizedTransportTypeIds?.length
            ? await this.resolveTransportTypes(dto.authorizedTransportTypeIds)
            : [];

        const customer = this.customerRepo.create({
            name: dto.name,
            document: dto.document,
            address: dto.address,
            email: dto.email,
            phone: dto.phone,
            authorizedTransportTypes: authorizedTypes,
        });

        return this.customerRepo.save(customer);
    }

    async update(id: string, dto: UpdateCustomerDto): Promise<Customer> {
        const customer = await this.findOneOrFail(id);

        if (dto.name) customer.name = dto.name;
        if (dto.address) customer.address = dto.address;
        if (dto.email) customer.email = dto.email;
        if (dto.phone) customer.phone = dto.phone;

        if (dto.authorizedTransportTypeIds !== undefined) {
            customer.authorizedTransportTypes = await this.resolveTransportTypes(dto.authorizedTransportTypeIds);
        }

        return this.customerRepo.save(customer);
    }

    async findAll(dto: FindCustomersDto): Promise<{ data: Customer[]; total: number }> {
        const where: Record<string, unknown> = {};
        if (dto.name) where['name'] = ILike(`%${dto.name}%`);
        if (dto.document) where['document'] = dto.document;

        const [data, total] = await this.customerRepo.findAndCount({
            where,
            take: dto.limit ?? 20,
            skip: ((dto.page ?? 1) - 1) * (dto.limit ?? 20),
            order: { createdAt: 'DESC' },
        });

        return { data, total };
    }

    async findOne(id: string): Promise<Customer> {
        return this.findOneOrFail(id);
    }

    /** Checks if a transport type is authorized for a given customer */
    async isTransportAuthorized(customerId: string, transportTypeId: string): Promise<boolean> {
        const customer = await this.findOneOrFail(customerId);
        return customer.authorizedTransportTypes.some((t) => t.id === transportTypeId);
    }

    // ── Internals ──────────────────────────────────────────────────────────────

    private async findOneOrFail(id: string): Promise<Customer> {
        const customer = await this.customerRepo.findOne({ where: { id } });
        if (!customer) throw new NotFoundException(`Customer ${id} not found`);
        return customer;
    }

    private async resolveTransportTypes(ids: string[]): Promise<TransportAuthorization[]> {
        const types: TransportAuthorization[] = [];

        for (const id of ids) {
            this.logger.warn(`Transportation type ID: ${id}`);

            const t = await this.transportRefRepo.findOne({ where: { id } });
            if (!t) throw new NotFoundException(`TransportType ${id} not found`);
            types.push(t);
        }

        return types;
    }
}
