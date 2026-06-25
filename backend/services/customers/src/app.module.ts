import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ZodConfigService } from '@shipping/shared/dist/config/index';

import { CustomersModule } from './customers/customers.module';
import { Customer } from './customers/customers.entity';
import { TransportAuthorization } from './transport-authorizations/transport-authorization.entity';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
        }),
        TypeOrmModule.forRootAsync({
            imports: [ConfigModule],
            useFactory: (configService: ZodConfigService) => ({
                ...configService.getDatabaseConfig(),
                entities: [Customer, TransportAuthorization],
            }),
            inject: [ConfigService],
            name: `${CustomersModule.name.toLowerCase()}-svc-connection`,
        }),
        CustomersModule,
    ],
})
export class AppModule {}
