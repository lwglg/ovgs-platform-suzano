import { z } from 'zod';

import { databaseConnectionTypes, environmentTypes } from '../types';

const semverRegex =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;
const relativeEndpointRegex = /^\/[a-zA-Z0-9\-_/]+$/;

export const envSchema = z.object({
    DB_TYPE: z.enum(databaseConnectionTypes).default('postgres'),
    DB_HOST: z
        .string({ message: 'You must specified the hostname for the database service' })
        .transform((val) => val.trim().toLowerCase()),
    DB_PORT: z
        .string({ message: 'You must specified the port for the database service' })
        .transform((val) => parseInt(val, 10)),
    DB_USER: z
        .string({ message: 'You must specified a valid username for the database service' })
        .transform((val) => val.trim()),
    DB_PASS: z
        .string({ message: 'You must specified a valid password for the database service' })
        .transform((val) => val.trim()),
    DB_NAME: z.string({ message: 'You must specified a valid database name' }).transform((val) => val.trim()),

    NODE_ENV: z
        .enum(environmentTypes)
        .transform((val) => val.trim().toLowerCase())
        .default('development'),
    PORT: z
        .string({ message: 'You must specified a valid port for API gateway service' })
        .transform((val) => parseInt(val, 10))
        .default(3000),
    NATS_URL: z
        .string({ message: 'You must specified a valid URL to connect to the NATS JetStream service' })
        .transform((val) => val.trim().toLowerCase()),
    API_ROOT: z
        .string()
        .regex(relativeEndpointRegex, {
            message: 'Invalid endpoint path format',
        })
        .default('api/v1'),

    SWAGGER_UI_PAGE_TITLE: z.string({ message: 'You must specified a title for the Swagger UI interface' }),
    SWAGGER_UI_PAGE_DESCRIPTION: z.string({ message: 'You must specified a description for the Swagger UI interface' }),
    SWAGGER_UI_API_VERSION: z
        .string()
        .regex(semverRegex, {
            message: 'Invalid semantic version format (e.g., 1.2.3 or 1.0.0-alpha.1)',
        })
        .default('1.0'),
    SWAGGER_UI_DOCS_ROOT: z
        .string()
        .regex(relativeEndpointRegex, {
            message: 'Invalid endpoint path format',
        })
        .default('api/docs'),
    SWAGGER_UI_API_TAGS: z
        .string({ message: 'You must specified a comma-separated list with the API tags for the Swagger UI interface' })
        .transform((val) => val.split(',').map((item) => item.trim()))
        .pipe(z.array(z.string().min(1, 'Tag list cannot be empty'))),
    SWAGGER_UI_CONTACT_NAME: z.string({ message: "You must provide the developer's name for Swagger UI interface" }),
    SWAGGER_UI_CONTACT_EMAIL: z.email({
        message: "You must provide a valid developer's email for Swagger UI interface",
    }),
    SWAGGER_UI_CONTACT_PAGE_URL: z.url().default('https://github.com/lwglg'),
});

export type EnvConfig = z.infer<typeof envSchema>;
