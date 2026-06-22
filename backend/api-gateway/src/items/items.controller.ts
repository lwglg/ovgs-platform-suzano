import { Body, Controller, Get, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { NATS_SUBJECTS } from '@shipping/shared';

@ApiTags('Items')
@Controller('items')
export class ItemsController {
    constructor(@Inject('NATS_CLIENT') private readonly client: ClientProxy) {}

    @Post()
    @ApiOperation({ summary: 'Create a new item/product (SKU-based)' })
    create(@Body() dto: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.ITEM_CREATE, dto));
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Edit an existing item' })
    update(@Param('id') id: string, @Body() dto: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.ITEM_UPDATE, { id, dto }));
    }

    @Get()
    @ApiOperation({ summary: 'List items with optional filters (sku, name, category)' })
    findAll(@Query() query: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.ITEM_FIND_ALL, query));
    }
}
