import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export type TSwaggerUiDocumentParams = {
    apiVersion?: string;
    docsRoot?: string;
    title: string;
    contact?: {
        name: string;
        email: string;
        pageUrl?: string;
    };
    description: string;
    tags: string[];
};

export const defaultDocParams: Partial<TSwaggerUiDocumentParams> = {
    apiVersion: '1.0',
    docsRoot: 'api/docs',
};

export function buildSwaggerUiDocument(nestjsApp: INestApplication, docsParams: TSwaggerUiDocumentParams) {
    const params: TSwaggerUiDocumentParams = docsParams;

    // Make a sweep of the incoming params, plugging default param values when its undefined
    for (const [key, value] of Object.entries(defaultDocParams)) {
        if (params[key] === undefined) {
            params[key] = value;
        }
    }

    const { title, description, apiVersion, tags, docsRoot, contact } = params;

    const builder = new DocumentBuilder().setTitle(title).setDescription(description).setVersion(apiVersion);

    if (contact !== undefined) {
        const { name, pageUrl, email } = contact;

        builder.setContact(name, pageUrl, email);
    }

    for (const tag in tags) {
        builder.addTag(tag);
    }

    const config = builder.build();
    const document = SwaggerModule.createDocument(nestjsApp, config);

    SwaggerModule.setup(docsRoot, nestjsApp, document);
}
