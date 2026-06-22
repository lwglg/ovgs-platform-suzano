import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TransportationType } from './transportation-type.entity';
import {
    CreateTransportationTypeDto,
    FindTransportationTypesDto,
    UpdateTransportationTypeDto,
} from './transportation-type.dto';

@Injectable()
export class TransportationService {
    constructor(
        @InjectRepository(TransportationType)
        private readonly repo: Repository<TransportationType>,
    ) {}

    async create(dto: CreateTransportationTypeDto): Promise<TransportationType> {
        const existing = await this.repo.findOne({ where: { code: dto.code } });
        if (existing) {
            throw new BadRequestException(`Transportation type ${dto.code} already exists`);
        }

        const type = this.repo.create(dto);
        return this.repo.save(type);
    }

    async update(id: string, dto: UpdateTransportationTypeDto): Promise<TransportationType> {
        const type = await this.findOneOrFail(id);
        Object.assign(type, dto);
        return this.repo.save(type);
    }

    async findAll(dto: FindTransportationTypesDto): Promise<{ data: TransportationType[]; total: number }> {
        const where: Record<string, unknown> = {};
        if (dto.code) where['code'] = dto.code;
        if (dto.active !== undefined) where['active'] = dto.active;

        const [data, total] = await this.repo.findAndCount({
            where,
            take: dto.limit ?? 20,
            skip: ((dto.page ?? 1) - 1) * (dto.limit ?? 20),
            order: { code: 'ASC' },
        });

        return { data, total };
    }

    async findOne(id: string): Promise<TransportationType> {
        return this.findOneOrFail(id);
    }

    private async findOneOrFail(id: string): Promise<TransportationType> {
        const type = await this.repo.findOne({ where: { id } });
        if (!type) throw new NotFoundException(`TransportationType ${id} not found`);
        return type;
    }
}
