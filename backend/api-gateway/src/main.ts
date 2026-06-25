import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ZodConfigService } from '@shipping/shared/dist/config/index';

import { buildSwaggerUiDocument } from './swagger-ui';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    const logger = new Logger(`api-gateway:${bootstrap.name}`);
    const zodConfigService = app.get(ZodConfigService);
    const config = zodConfigService.validate();

    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    app.setGlobalPrefix(config.API_ROOT);

    buildSwaggerUiDocument(app, {
        title: config.SWAGGER_UI_PAGE_TITLE,
        description: config.SWAGGER_UI_PAGE_DESCRIPTION,
        apiVersion: config.SWAGGER_UI_API_VERSION,
        tags: config.SWAGGER_UI_API_TAGS,
        docsRoot: config.SWAGGER_UI_DOCS_ROOT,
        contact: {
            name: config.SWAGGER_UI_CONTACT_NAME,
            email: config.SWAGGER_UI_CONTACT_EMAIL,
            pageUrl: config.SWAGGER_UI_CONTACT_PAGE_URL,
        },
    });

    await app.listen(config.PORT);

    logger.log(`API Gateway running on http://localhost:${config.PORT}`);
    logger.log(`Swagger UI interface at http://localhost:${config.PORT}/${config.SWAGGER_UI_DOCS_ROOT}`);
}

bootstrap();
