import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { $ZodIssue } from 'zod/v4/core';

import { envSchema, type EnvConfig } from './schema';
import { databaseConfig } from './database';

@Injectable()
export class ZodConfigService implements OnModuleInit {
    private config: EnvConfig;

    constructor(private readonly configService: ConfigService) {}

    onModuleInit() {
        const raw = this.configService.get<string>('NODE_ENV') as string;
        const parsed = envSchema.safeParse(raw ? { NODE_ENV: raw } : {});

        if (!parsed.success) {
            const errors = parsed.error.issues
                .map((err: $ZodIssue) => `${err.path.join('.')}: ${err.message}`)
                .join('\n  - ');

            throw new Error(`Environment variables validation failed:\n  - ${errors}`);
        }

        this.config = parsed.data;
    }

    get<T extends keyof EnvConfig>(key: T): EnvConfig[T] {
        return this.config[key];
    }

    // Convenience method for DB config
    getDatabaseConfig(): any {
        return databaseConfig(this.config);
    }

    validate(): EnvConfig {
        if (!this.config) {
            throw new Error(`${ZodConfigService.name} not initialized (onModuleInit failed)`);
        }
        return this.config;
    }
}
