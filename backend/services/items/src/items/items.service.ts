import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository } from 'typeorm';
import { CreateItemDto, FindItemsDto, UpdateItemDto } from './items.dto';
import { Item } from './items.entity';

@Injectable()
export class ItemsService {
    constructor(
        @InjectRepository(Item)
        private readonly repo: Repository<Item>,
    ) {}

    async create(dto: CreateItemDto): Promise<Item> {
        const exists = await this.repo.findOne({ where: { sku: dto.sku } });
        if (exists) throw new BadRequestException(`Item with SKU ${dto.sku} already exists`);
        return this.repo.save(this.repo.create(dto));
    }

    async update(id: string, dto: UpdateItemDto): Promise<Item> {
        const item = await this.findOneOrFail(id);
        Object.assign(item, dto);
        return this.repo.save(item);
    }

    async findAll(dto: FindItemsDto): Promise<{ data: Item[]; total: number }> {
        const where: Record<string, unknown> = {};
        if (dto.sku) where['sku'] = dto.sku;
        if (dto.name) where['name'] = ILike(`%${dto.name}%`);
        if (dto.category) where['category'] = dto.category;

        const [data, total] = await this.repo.findAndCount({
            where,
            take: dto.limit ?? 20,
            skip: ((dto.page ?? 1) - 1) * (dto.limit ?? 20),
        });
        return { data, total };
    }

    async findByIds(ids: string[]): Promise<Item[]> {
        return this.repo.findBy({ id: In(ids) });
    }

    async findOne(id: string): Promise<Item> {
        return this.findOneOrFail(id);
    }

    private async findOneOrFail(id: string): Promise<Item> {
        const item = await this.repo.findOne({ where: { id } });
        if (!item) throw new NotFoundException(`Item ${id} not found`);
        return item;
    }
}
