import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ZodConfigService } from '@shipping/shared/dist/config/index';

import { OrdersModule } from './orders/orders.module';
import { Order } from './orders/orders.entity';
import { OrderItem } from './orders/order-item.entity';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
        }),
        TypeOrmModule.forRootAsync({
            imports: [ConfigModule],
            useFactory: (configService: ZodConfigService) => ({
                ...configService.getDatabaseConfig(),
                entities: [Order, OrderItem],
            }),
            inject: [ConfigService],
            name: `${OrdersModule.name.toLowerCase()}-svc-connection`,
        }),
        OrdersModule,
    ],
    providers: [ZodConfigService],
    exports: [ZodConfigService],
})
export class AppModule {}
