import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from './audit/audit.module';
import { AuditEvent } from './audit/audit-event.entity';

@Module({
    imports: [
        TypeOrmModule.forRoot({
            type: 'postgres',
            host: process.env.DB_HOST || 'localhost',
            port: Number(process.env.DB_PORT) || 5432,
            username: process.env.DB_USER || 'shipping',
            password: process.env.DB_PASS || 'shipping',
            database: process.env.DB_NAME || 'audit_db',
            entities: [AuditEvent],
            synchronize: process.env.NODE_ENV !== 'production',
        }),
        AuditModule,
    ],
})
export class AppModule {}
