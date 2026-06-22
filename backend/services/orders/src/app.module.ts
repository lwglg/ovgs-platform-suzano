import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from './orders/orders.entity';
import { OrderItem } from './orders/order-item.entity';
import { OrdersModule } from './orders/orders.module';

@Module({
    imports: [
        TypeOrmModule.forRoot({
            type: 'postgres',
            host: process.env.DB_HOST || 'localhost',
            port: Number(process.env.DB_PORT) || 5432,
            username: process.env.DB_USER || 'shipping',
            password: process.env.DB_PASS || 'shipping',
            database: process.env.DB_NAME || 'items_db',
            entities: [Order, OrderItem],
            synchronize: process.env.NODE_ENV !== 'production',
        }),
        OrdersModule,
    ],
})
export class AppModule {}
