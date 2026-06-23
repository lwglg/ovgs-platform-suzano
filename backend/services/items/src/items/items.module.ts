import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Item } from './items.entity';
import { ItemsService } from './items.service';
import { ItemsController } from './items.controller';
import { SeederService } from '../seed/seeder.service';

@Module({
    imports: [TypeOrmModule.forFeature([Item])],
    controllers: [ItemsController],
    providers: [ItemsService, SeederService],
    exports: [ItemsService],
})
export class ItemsModule {}
