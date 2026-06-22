import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditEvent } from './audit-event.entity';
import { AuditService } from './audit.service';
import { AuditController } from './audit.controller';

@Module({
    imports: [TypeOrmModule.forFeature([AuditEvent])],
    controllers: [AuditController],
    providers: [AuditService],
})
export class AuditModule {}
