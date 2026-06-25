import { Body, Controller, Get, Inject, Logger, Param, Patch, Post, Query } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { NATS_SUBJECTS } from '@shipping/shared';

@ApiTags('Customers')
@Controller('customers')
export class CustomersController {
    constructor(@Inject('NATS_CLIENT') private readonly client: ClientProxy) {}

    private logger: Logger = new Logger(CustomersController.name);

    @Post()
    @ApiOperation({ summary: 'Create a new customer' })
    create(@Body() dto: Record<string, unknown>) {
        this.logger.warn(`Creating customer payload: ${JSON.stringify(dto)}`);

        return firstValueFrom(this.client.send(NATS_SUBJECTS.CUSTOMER_CREATE, dto));
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update customer data' })
    update(@Param('id') id: string, @Body() dto: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.CUSTOMER_UPDATE, { id, dto }));
    }

    @Get()
    @ApiOperation({ summary: 'List customers with optional filters' })
    findAll(@Query() query: Record<string, unknown>) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.CUSTOMER_FIND_ALL, query));
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a single customer by ID' })
    findOne(@Param('id') id: string) {
        return firstValueFrom(this.client.send(NATS_SUBJECTS.CUSTOMER_FIND_ONE, id));
    }
}
