import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ValidationPipe } from '@nestjs/common';
import { ZodConfigService } from '@shipping/shared/dist/config/index';

import { AppModule } from './app.module';

async function bootstrap() {
    const logger = new Logger(`audit-svc:${bootstrap.name}`);
    const app = await NestFactory.create(AppModule);
    const zodConfigService = app.get(ZodConfigService);
    const config = zodConfigService.validate();

    app.connectMicroservice<MicroserviceOptions>({
        transport: Transport.NATS,
        options: {
            servers: [config.NATS_URL],
            queue: 'orders-queue',
            abortOnError: true,
        },
    });

    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));

    await app.startAllMicroservices();
    await app.init();

    logger.log('Orders microservice is listening');
}

bootstrap();
