import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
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
            queue: 'audit-queue',
            abortOnError: true,
        },
    });

    await app.startAllMicroservices();
    await app.init();

    logger.log('Audit microservice is listening');
}

bootstrap();
