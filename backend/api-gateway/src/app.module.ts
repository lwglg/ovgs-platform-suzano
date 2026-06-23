import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { APP_FILTER } from '@nestjs/core';
import { CustomersController } from './customers/customers.controller';
import { TransportationController } from './transportation/transportation.controller';
import { ItemsController } from './items/items.controller';
import { OrdersController } from './orders/orders.controller';
import { AuditController } from './audit/audit.controller';
import { AllExceptionsFilter } from './common/rpc-exception.filter';

@Module({
    imports: [
        ClientsModule.register([
            {
                name: 'NATS_CLIENT',
                transport: Transport.NATS,
                options: {
                    servers: [process.env.NATS_URL || 'nats://msgbroker:4222'],
                },
            },
        ]),
    ],
    controllers: [CustomersController, TransportationController, ItemsController, OrdersController, AuditController],
    providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule {}
