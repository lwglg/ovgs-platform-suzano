import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ZodConfigService } from '@shipping/shared/dist/config/index';

import { AuditModule } from './audit/audit.module';
import { AuditEvent } from './audit/audit-event.entity';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
        }),
        TypeOrmModule.forRootAsync({
            imports: [ConfigModule],
            useFactory: (configService: ZodConfigService) => ({
                ...configService.getDatabaseConfig(),
                entities: [AuditEvent],
            }),
            inject: [ConfigService],
            name: `${AuditModule.name.toLowerCase()}-svc-connection`,
        }),
        AuditModule,
    ],
    providers: [ZodConfigService],
    exports: [ZodConfigService],
})
export class AppModule {}
