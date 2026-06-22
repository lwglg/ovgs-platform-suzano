import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { NATS_SUBJECTS } from '@shipping/shared';
import { ItemsService } from './items.service';
import { CreateItemDto, FindItemsDto, UpdateItemDto } from './items.dto';

@Controller()
export class ItemsController {
    constructor(private readonly service: ItemsService) {}

    @MessagePattern(NATS_SUBJECTS.ITEM_CREATE)
    create(@Payload() dto: CreateItemDto) {
        return this.service.create(dto);
    }

    @MessagePattern(NATS_SUBJECTS.ITEM_UPDATE)
    update(@Payload() payload: { id: string; dto: UpdateItemDto }) {
        return this.service.update(payload.id, payload.dto);
    }

    @MessagePattern(NATS_SUBJECTS.ITEM_FIND_ALL)
    findAll(@Payload() dto: FindItemsDto) {
        return this.service.findAll(dto);
    }

    /** Internal subject for order service to validate item ids */
    @MessagePattern('shipping.item.findByIds')
    findByIds(@Payload() ids: string[]) {
        return this.service.findByIds(ids);
    }
}
