import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ZodConfigService } from '@shipping/shared/dist/config/index';

import { ItemsModule } from './items/items.module';
import { Item } from './items/items.entity';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
        }),
        TypeOrmModule.forRootAsync({
            imports: [ConfigModule],
            useFactory: (configService: ZodConfigService) => ({
                ...configService.getDatabaseConfig(),
                entities: [Item],
            }),
            inject: [ConfigService],
            name: `${ItemsModule.name.toLowerCase()}-svc-connection`,
        }),
        ItemsModule,
    ],
})
export class AppModule {}
