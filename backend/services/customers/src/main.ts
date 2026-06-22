import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ValidationPipe } from '@nestjs/common';

import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
        transport: Transport.NATS,
        options: {
            servers: [process.env.NATS_URL || 'nats://msgbroker:4222'],
            queue: 'customers-queue',
        },
    });

    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.listen();
    console.log('Customers microservice is listening');
}

bootstrap();
