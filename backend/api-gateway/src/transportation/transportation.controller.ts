import { Body, Controller, Get, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { NATS_SUBJECTS } from '@shipping/shared';

@ApiTags('Transportation Types')
@Controller('transportation-types')
export class TransportationController {
    constructor(@Inject('NATS_CLIENT') private readonly client: ClientProxy) {}

    @Post()
    @ApiOperation({ summary: 'Register a new transportation type (e.g. CAMINHAO, CARRETA)' })
    create(@Body() dto: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.TRANSPORT_CREATE, dto));
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a transportation type' })
    update(@Param('id') id: string, @Body() dto: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.TRANSPORT_UPDATE, { id, dto }));
    }

    @Get()
    @ApiOperation({ summary: 'List transportation types' })
    findAll(@Query() query: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.TRANSPORT_FIND_ALL, query));
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get details of a single transportation type' })
    findOne(@Param('id') id: string) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.TRANSPORT_FIND_ONE, id));
    }
}
