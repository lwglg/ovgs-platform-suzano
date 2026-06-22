import {
    ArrayMinSize,
    IsArray,
    IsDateString,
    IsIn,
    IsOptional,
    IsPositive,
    IsString,
    IsUUID,
    MaxLength,
    Min,
    ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { OrderStatus } from '@shipping/shared';

export class OrderItemInputDto {
    @IsUUID('4')
    itemId: string;

    @IsPositive()
    @Min(1)
    quantity: number;
}

export class CreateOrderDto {
    @IsUUID('4')
    customerId: string;

    @IsUUID('4')
    transportationTypeId: string;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => OrderItemInputDto)
    items: OrderItemInputDto[];

    @IsOptional()
    @IsString()
    @MaxLength(500)
    notes?: string;
}

export class UpdateOrderStatusDto {
    @IsIn(Object.values(OrderStatus))
    status: OrderStatus;
}

export class ScheduleOrderDto {
    @IsDateString()
    deliveryDate: string;

    @IsOptional()
    @IsString()
    serviceWindowStart?: string;

    @IsOptional()
    @IsString()
    serviceWindowEnd?: string;
}

export class FindOrdersDto {
    @IsOptional()
    @IsIn(Object.values(OrderStatus))
    status?: OrderStatus;

    @IsOptional()
    @IsUUID('4')
    customerId?: string;

    @IsOptional()
    @IsUUID('4')
    transportationTypeId?: string;

    @IsOptional()
    @IsDateString()
    date?: string;

    @IsOptional()
    page?: number;

    @IsOptional()
    limit?: number;
}
