import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { type EnvConfig } from './schema';

export const databaseConfig = (env: EnvConfig): TypeOrmModuleOptions => ({
    type: env.DB_TYPE as any,
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASS,
    database: env.DB_NAME,
    synchronize: env.NODE_ENV !== 'production',
    logging: env.NODE_ENV !== 'production',
});
