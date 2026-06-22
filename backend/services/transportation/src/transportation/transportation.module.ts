import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransportationType } from './transportation-type.entity';
import { TransportationService } from './transportation.service';
import { TransportationController } from './transportation.controller';

@Module({
    imports: [TypeOrmModule.forFeature([TransportationType])],
    controllers: [TransportationController],
    providers: [TransportationService],
})
export class TransportationModule {}
