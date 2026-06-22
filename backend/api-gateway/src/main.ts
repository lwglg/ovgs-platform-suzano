import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    app.setGlobalPrefix('api/v1');

    // ── Swagger / OpenAPI ──────────────────────────────────────────────────────
    const config = new DocumentBuilder()
        .setTitle('Shipping Order Management API')
        .setDescription(
            'RESTful API gateway for the event-driven shipping order management platform. ' +
                'Routes requests to NestJS microservices via NATS.',
        )
        .setVersion('1.0')
        .addTag('Customers')
        .addTag('Transportation Types')
        .addTag('Items')
        .addTag('Shipping Orders')
        .addTag('Audit')
        .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);

    const port = process.env.PORT || 3000;
    await app.listen(port);
    console.log(`API Gateway running on http://localhost:${port}`);
    console.log(`Swagger docs at  http://localhost:${port}/api/docs`);
}

bootstrap();
