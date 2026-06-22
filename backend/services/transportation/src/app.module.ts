import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransportationModule } from './transportation/transportation.module';
import { TransportationType } from './transportation/transportation-type.entity';

@Module({
    imports: [
        TypeOrmModule.forRoot({
            type: 'postgres',
            host: process.env.DB_HOST || 'localhost',
            port: Number(process.env.DB_PORT) || 5432,
            username: process.env.DB_USER || 'shipping',
            password: process.env.DB_PASS || 'shipping',
            database: process.env.DB_NAME || 'transportation_db',
            entities: [TransportationType],
            synchronize: process.env.NODE_ENV !== 'production',
        }),
        TransportationModule,
    ],
})
export class AppModule {}
