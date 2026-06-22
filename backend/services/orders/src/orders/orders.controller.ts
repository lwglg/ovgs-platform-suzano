import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { NATS_SUBJECTS } from '@shipping/shared';
import { OrdersService } from './orders.service';
import { CreateOrderDto, FindOrdersDto, ScheduleOrderDto, UpdateOrderStatusDto } from './orders.dto';

@Controller()
export class OrdersController {
    constructor(private readonly service: OrdersService) {}

    @MessagePattern(NATS_SUBJECTS.ORDER_CREATE)
    create(@Payload() dto: CreateOrderDto) {
        return this.service.create(dto);
    }

    @MessagePattern(NATS_SUBJECTS.ORDER_UPDATE_STATUS)
    updateStatus(@Payload() payload: { id: string; dto: UpdateOrderStatusDto }) {
        return this.service.updateStatus(payload.id, payload.dto);
    }

    @MessagePattern(NATS_SUBJECTS.ORDER_SCHEDULE)
    schedule(@Payload() payload: { id: string; dto: ScheduleOrderDto }) {
        return this.service.schedule(payload.id, payload.dto);
    }

    @MessagePattern(NATS_SUBJECTS.ORDER_RESCHEDULE)
    reschedule(@Payload() payload: { id: string; dto: ScheduleOrderDto }) {
        return this.service.schedule(payload.id, payload.dto); // same logic
    }

    @MessagePattern(NATS_SUBJECTS.ORDER_FIND_ALL)
    findAll(@Payload() dto: FindOrdersDto) {
        return this.service.findAll(dto);
    }

    @MessagePattern(NATS_SUBJECTS.ORDER_FIND_ONE)
    findOne(@Payload() id: string) {
        return this.service.findOne(id);
    }
}
