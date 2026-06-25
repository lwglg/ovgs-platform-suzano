import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ZodConfigService } from '@shipping/shared/dist/config/index';

import { TransportationModule } from './transportation/transportation.module';
import { TransportationType } from './transportation/transportation-type.entity';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
        }),
        TypeOrmModule.forRootAsync({
            imports: [ConfigModule],
            useFactory: (configService: ZodConfigService) => ({
                ...configService.getDatabaseConfig(),
                entities: [TransportationType],
            }),
            inject: [ConfigService],
            name: `${TransportationModule.name.toLowerCase()}-svc-connection`,
        }),
        TransportationModule,
    ],
})
export class AppModule {}
