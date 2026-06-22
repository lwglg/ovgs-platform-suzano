import { Body, Controller, Get, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { NATS_SUBJECTS, OrderStatus } from '@shipping/shared';

@ApiTags('Shipping Orders')
@Controller('orders')
export class OrdersController {
    constructor(@Inject('NATS_CLIENT') private readonly client: ClientProxy) {}

    // ── CRUD ─────────────────────────────────────────────────────────────────

    @Post()
    @ApiOperation({ summary: 'Create a new shipping order' })
    create(@Body() dto: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.ORDER_CREATE, dto));
    }

    @Get()
    @ApiOperation({ summary: 'List orders — supports filters: status, customerId, transportationTypeId, date' })
    @ApiQuery({ name: 'status', enum: OrderStatus, required: false })
    @ApiQuery({ name: 'customerId', required: false })
    @ApiQuery({ name: 'transportationTypeId', required: false })
    @ApiQuery({ name: 'date', required: false, description: 'ISO date YYYY-MM-DD' })
    @ApiQuery({ name: 'page', required: false })
    @ApiQuery({ name: 'limit', required: false })
    findAll(@Query() query: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.ORDER_FIND_ALL, query));
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get full details of a shipping order' })
    findOne(@Param('id') id: string) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.ORDER_FIND_ONE, id));
    }

    // ── Status FSM ────────────────────────────────────────────────────────────

    @Patch(':id/status')
    @ApiOperation({
        summary: 'Advance order status following FSM: CREATED→PLANNED→SCHEDULED→IN_TRANSPORT→DELIVERED',
    })
    updateStatus(@Param('id') id: string, @Body() dto: { status: OrderStatus }) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.ORDER_UPDATE_STATUS, { id, dto }));
    }

    // ── Scheduling ────────────────────────────────────────────────────────────

    @Post(':id/schedule')
    @ApiOperation({ summary: 'Define delivery date and service window for an order' })
    schedule(@Param('id') id: string, @Body() dto: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.ORDER_SCHEDULE, { id, dto }));
    }

    @Patch(':id/reschedule')
    @ApiOperation({ summary: 'Reschedule an already-scheduled order' })
    reschedule(@Param('id') id: string, @Body() dto: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.ORDER_RESCHEDULE, { id, dto }));
    }

    // ── Audit trail ───────────────────────────────────────────────────────────

    @Get(':id/audit')
    @ApiOperation({ summary: 'Retrieve the full audit trail of a shipping order' })
    getAuditTrail(@Param('id') id: string) {
        return firstValueFrom(this.client.send('audit.findByOrderId', id));
    }
}
