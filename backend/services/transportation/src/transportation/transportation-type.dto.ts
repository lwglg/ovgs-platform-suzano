import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';

export class CreateTransportationTypeDto {
    @IsNotEmpty()
    @IsString()
    @MaxLength(50)
    code: string;

    @IsNotEmpty()
    @IsString()
    @MaxLength(200)
    description: string;

    @IsOptional()
    @IsNumber()
    @IsPositive()
    maxWeightKg?: number;

    @IsOptional()
    @IsNumber()
    @IsPositive()
    maxVolumeM3?: number;
}

export class UpdateTransportationTypeDto {
    @IsOptional()
    @IsString()
    @MaxLength(200)
    description?: string;

    @IsOptional()
    @IsNumber()
    @IsPositive()
    maxWeightKg?: number;

    @IsOptional()
    @IsNumber()
    @IsPositive()
    maxVolumeM3?: number;

    @IsOptional()
    @IsBoolean()
    active?: boolean;
}

export class FindTransportationTypesDto {
    @IsOptional()
    @IsString()
    code?: string;

    @IsOptional()
    @IsBoolean()
    active?: boolean;

    @IsOptional()
    page?: number;

    @IsOptional()
    limit?: number;
}
