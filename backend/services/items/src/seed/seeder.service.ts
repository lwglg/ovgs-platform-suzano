import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Item } from '../items/items.entity';

import { SEED_ITEMS } from './seed-data';

@Injectable()
export class SeederService implements OnApplicationBootstrap {
    private readonly logger = new Logger(SeederService.name);

    constructor(
        @InjectRepository(Item)
        private readonly itemRepo: Repository<Item>,
    ) {}

    async onApplicationBootstrap(): Promise<void> {
        if (process.env.SEED_ON_STARTUP !== 'true') return;
        await this.seed();
    }

    async seed(): Promise<void> {
        this.logger.log('Running item seeder...');
        let inserted = 0;

        for (const seedItem of SEED_ITEMS) {
            const exists = await this.itemRepo.findOne({ where: { sku: seedItem.sku } });
            if (!exists) {
                await this.itemRepo.save(this.itemRepo.create(seedItem));
                inserted++;
            }
        }

        this.logger.log(`Seeder complete — ${inserted} new items inserted.`);
    }
}
