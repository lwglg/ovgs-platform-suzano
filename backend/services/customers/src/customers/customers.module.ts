import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Customer } from './customers.entity';
import { CustomersService } from './customers.service';
import { CustomersController } from './customers.controller';
import { TransportAuthorization } from '../transport-authorizations/transport-authorization.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Customer, TransportAuthorization])],
    controllers: [CustomersController],
    providers: [CustomersService],
    exports: [CustomersService],
})
export class CustomersModule {}
