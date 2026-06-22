import type { Config } from '@jest/types';

const config: Config.InitialOptions = {
    // TypeScript support
    preset: 'ts-jest',

    // Test environment (use 'jsdom' for browser/UI tests)
    testEnvironment: 'node',

    // File locations
    roots: ['<rootDir>/src'],
    testMatch: ['**/?(*.)+(spec|test).ts'],

    // Transform TypeScript files
    transform: {
        '^.+\\.ts$': [
            'ts-jest',
            {
                tsconfig: 'tsconfig.json', // Optional: extend tsconfig for test-specific settings
            },
        ],
    },

    // Handle path aliases (must match tsconfig.json 'paths')
    moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1',
        '@shipping-shared': '"<rootDir>/../../shared/src/index.ts"',
    },

    // File extensions
    moduleFileExtensions: ['ts', 'js', 'json'],

    // Coverage settings (optional)
    collectCoverageFrom: ['src/**/*.ts', '!src/**/*.d.ts', '!src/**/*.test.ts'],
    coverageThreshold: {
        global: {
            branches: 80,
            functions: 80,
            lines: 80,
            statements: 80,
        },
    },
    coverageDirectory: '../coverage',
};

export default config;
