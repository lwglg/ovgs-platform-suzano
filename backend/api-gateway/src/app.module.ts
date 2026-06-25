import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ZodConfigService } from '@shipping/shared/dist/config/index';

import { CustomersController } from './customers/customers.controller';
import { TransportationController } from './transportation/transportation.controller';
import { ItemsController } from './items/items.controller';
import { OrdersController } from './orders/orders.controller';
import { AuditController } from './audit/audit.controller';
import { AllExceptionsFilter } from './common/rpc-exception.filter';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
        }),
        ClientsModule.registerAsync([
            {
                name: 'NATS_CLIENT',
                imports: [ConfigModule],
                inject: [ConfigService],
                useFactory: (configService: ZodConfigService) => ({
                    ...configService.getDatabaseConfig(),
                    options: {
                        transport: Transport.NATS,
                        options: {
                            servers: [configService.get('NATS_URL')],
                        },
                    },
                }),
            },
        ]),
    ],
    controllers: [CustomersController, TransportationController, ItemsController, OrdersController, AuditController],
    providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }, ZodConfigService],
    exports: [ZodConfigService],
})
export class AppModule {}
