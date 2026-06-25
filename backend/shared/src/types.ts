export const databaseConnectionTypes = [
    'mysql',
    'mariadb',
    'postgres',
    'cockroachdb',
    'sqlite',
    'mssql',
    'sap',
    'oracle',
    'cordova',
    'nativescript',
    'react-native',
    'sqljs',
    'mongodb',
    'aurora-mysql',
    'aurora-postgres',
    'expo',
    'better-sqlite3',
    'capacitor',
    'spanner',
];

export const environmentTypes = ['development', 'production', 'test'];

export type DatabaseConnectionType = (typeof databaseConnectionTypes)[number];
export type EnvironmentType = (typeof environmentTypes)[number];
