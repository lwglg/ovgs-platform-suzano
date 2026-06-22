import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { NATS_SUBJECTS } from '@shipping/shared';
import { TransportationService } from './transportation.service';
import {
    CreateTransportationTypeDto,
    FindTransportationTypesDto,
    UpdateTransportationTypeDto,
} from './transportation-type.dto';

@Controller()
export class TransportationController {
    constructor(private readonly service: TransportationService) {}

    @MessagePattern(NATS_SUBJECTS.TRANSPORT_CREATE)
    create(@Payload() dto: CreateTransportationTypeDto) {
        return this.service.create(dto);
    }

    @MessagePattern(NATS_SUBJECTS.TRANSPORT_UPDATE)
    update(@Payload() payload: { id: string; dto: UpdateTransportationTypeDto }) {
        return this.service.update(payload.id, payload.dto);
    }

    @MessagePattern(NATS_SUBJECTS.TRANSPORT_FIND_ALL)
    findAll(@Payload() dto: FindTransportationTypesDto) {
        return this.service.findAll(dto);
    }

    @MessagePattern(NATS_SUBJECTS.TRANSPORT_FIND_ONE)
    findOne(@Payload() id: string) {
        return this.service.findOne(id);
    }
}
