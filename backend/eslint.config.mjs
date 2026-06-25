// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettierPlugin from 'eslint-plugin-prettier';
import prettierConfig from 'eslint-config-prettier';

export default tseslint.config(
  {
    // Ignore build, coverage, and dependency directories
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'eslint.config.mjs',
      '**/*.d.ts',
      '**/*.js.map',
      '**/*.js',
      '**/*.tsbuildinfo',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: [
      'api-gateway/**/*.ts',
      'services/**/*.ts',
      'shared/**/*.ts',
    ],
    plugins: {
      prettier: prettierPlugin,
    },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: [
          'api-gateway/tsconfig.eslint.json',
          'services/orders/tsconfig.eslint.json',
          'services/customers/tsconfig.json',
          'services/audit/tsconfig.json',
          'services/items/tsconfig.json',
          'services/transportation/tsconfig.json',
          'shared/tsconfig.json',
        ],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Custom rules matching standard NestJS patterns
      '@typescript-eslint/interface-name-prefix': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      'prettier/prettier': 'error',
    },
  },
  // Disables ESLint rules that conflict with Prettier
  prettierConfig,
);
