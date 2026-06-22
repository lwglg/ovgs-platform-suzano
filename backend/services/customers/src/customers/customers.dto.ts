import { IsEmail, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateCustomerDto {
    @IsNotEmpty()
    @IsString()
    @MaxLength(150)
    name: string;

    @IsNotEmpty()
    @IsString()
    @MaxLength(20)
    document: string;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    address?: string;

    @IsOptional()
    @IsEmail()
    email?: string;

    @IsOptional()
    @IsString()
    phone?: string;

    /** UUIDs of TransportType records to authorize for this customer */
    @IsOptional()
    @IsUUID('4', { each: true })
    authorizedTransportTypeIds?: string[];
}

export class UpdateCustomerDto {
    @IsOptional()
    @IsString()
    @MaxLength(150)
    name?: string;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    address?: string;

    @IsOptional()
    @IsEmail()
    email?: string;

    @IsOptional()
    @IsString()
    phone?: string;

    @IsOptional()
    @IsUUID('4', { each: true })
    authorizedTransportTypeIds?: string[];
}

export class FindCustomersDto {
    @IsOptional()
    @IsString()
    name?: string;

    @IsOptional()
    @IsString()
    document?: string;

    @IsOptional()
    page?: number;

    @IsOptional()
    limit?: number;
}
