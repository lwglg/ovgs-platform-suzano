import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { NATS_SUBJECTS } from '@shipping/shared';
import { CustomersService } from './customers.service';
import { CreateCustomerDto, FindCustomersDto, UpdateCustomerDto } from './customers.dto';

@Controller()
export class CustomersController {
    constructor(private readonly customersService: CustomersService) {}

    @MessagePattern(NATS_SUBJECTS.CUSTOMER_CREATE)
    create(@Payload() dto: CreateCustomerDto) {
        return this.customersService.create(dto);
    }

    @MessagePattern(NATS_SUBJECTS.CUSTOMER_UPDATE)
    update(@Payload() payload: { id: string; dto: UpdateCustomerDto }) {
        return this.customersService.update(payload.id, payload.dto);
    }

    @MessagePattern(NATS_SUBJECTS.CUSTOMER_FIND_ALL)
    findAll(@Payload() dto: FindCustomersDto) {
        return this.customersService.findAll(dto);
    }

    @MessagePattern(NATS_SUBJECTS.CUSTOMER_FIND_ONE)
    findOne(@Payload() id: string) {
        return this.customersService.findOne(id);
    }

    /** Internal subject for order service to validate authorization */
    @MessagePattern('shipping.customer.isTransportAuthorized')
    isTransportAuthorized(@Payload() payload: { customerId: string; transportTypeId: string }) {
        return this.customersService.isTransportAuthorized(payload.customerId, payload.transportTypeId);
    }
}
