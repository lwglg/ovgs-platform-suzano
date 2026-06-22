import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';

@ApiTags('Audit')
@Controller('audit')
export class AuditController {
    constructor(@Inject('NATS_CLIENT') private readonly client: ClientProxy) {}

    @Get()
    @ApiOperation({
        summary: 'Query audit events — filters: affectedEntityId, affectedEntity, actionType, from, to',
    })
    findAll(@Query() query: Record<string, unknown>) {
        return firstValueFrom(this.client.send('audit.findAll', query));
    }
}
