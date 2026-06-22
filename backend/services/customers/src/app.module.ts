import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomersModule } from './customers/customers.module';
import { Customer } from './customers/customers.entity';
import { TransportAuthorization } from './transport-authorizations/transport-authorization.entity';

@Module({
    imports: [
        TypeOrmModule.forRoot({
            type: 'postgres',
            host: process.env.DB_HOST || 'localhost',
            port: Number(process.env.DB_PORT) || 5432,
            username: process.env.DB_USER || 'shipping',
            password: process.env.DB_PASS || 'shipping',
            database: process.env.DB_NAME || 'customers_db',
            entities: [Customer, TransportAuthorization],
            synchronize: process.env.NODE_ENV !== 'production',
        }),
        CustomersModule,
    ],
})
export class AppModule {}
