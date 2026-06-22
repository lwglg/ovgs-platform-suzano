import globals from 'globals';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import js from '@eslint/js';
import { FlatCompat } from '@eslint/eslintrc';
import tsParser from '@typescript-eslint/parser';
import typescriptEslintEslintPlugin from '@typescript-eslint/eslint-plugin';
import workspaces from 'eslint-plugin-workspaces';

import simpleImportSort from "eslint-plugin-simple-import-sort"
import * as tsResolver from "eslint-import-resolver-typescript"
import sortDestructureKeys from "eslint-plugin-sort-destructure-keys"

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({
    baseDirectory: __dirname,
    recommendedConfig: js.configs.recommended,
    allConfig: js.configs.all,
});



export default [
    {
        ignores: ['**/.eslintrc.js'],
    },
    ...compat.extends(
        'plugin:@typescript-eslint/recommended',
        'plugin:prettier/recommended',
        'plugin:import/recommended',
        'plugin:import/typescript',
    ),
    {
        plugins: {
            '@typescript-eslint': typescriptEslintEslintPlugin,
            // "simple-import-sort": simpleImportSort,
            // "sort-destructure-keys": sortDestructureKeys,
            'workspaces': workspaces,
        },
        languageOptions: {
            globals: {
                ...globals.node,
                ...globals.jest,
            },
            parser: tsParser,
            ecmaVersion: 5,
            sourceType: 'module',

            parserOptions: {
                project: 'tsconfig.json',
                tsconfigRootDir: path.resolve(__dirname, './'),
            },
        },        
        settings: {
            "import-x/resolver": {
                name: "tsResolver",
                resolver: tsResolver,
                options: {
                    alwaysTryTypes: true,
                },
            },
            'import/resolver': {
                typescript: {
                    project: './tsconfig.json',
                },
            },
        },
        rules: {
            '@typescript-eslint/interface-name-prefix': 'off',
            '@typescript-eslint/explicit-function-return-type': 'off',
            '@typescript-eslint/explicit-module-boundary-types': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            'sort-imports': [
                'error',
                {
                    ignoreCase: false,
                    ignoreDeclarationSort: true, // don"t want to sort import lines, use eslint-plugin-import instead
                    ignoreMemberSort: false,
                    memberSyntaxSortOrder: ['none', 'all', 'multiple', 'single'],
                    allowSeparatedGroups: true,
                },
            ],
            // turn on errors for missing imports
            'import/no-unresolved': 'error',
            // 'import/no-named-as-default-member': 'off',
            // 'import/order': [
            //     'error',
            //     {
            //         groups: [
            //             'builtin',              // Built-in imports (come from NodeJS native) go first
            //             'external',             // <- External imports
            //             'internal',             // <- Absolute imports
            //             ['sibling', 'parent'],  // <- Relative imports, the sibling and parent types they can be mingled together
            //             'index',                // <- index imports
            //             'unknown',              // <- unknown
            //         ],
            //         'newlines-between': 'always',
            //         alphabetize: {
            //             // sort in ascending order. Options: ["ignore", "asc", "desc"]
            //             order: 'asc',
            //             // ignore case. Options: [true, false]
            //             caseInsensitive: true,
            //         },
            //     },
            // ],
            "workspaces/no-relative-imports": "error",
            "workspaces/require-dependency": "warn",
        },
    },
];
