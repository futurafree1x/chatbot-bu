/**
 * @file ESLint settings for the server and the shared package (NFR-18, NFR-19). The client
 * has its own, with its React rules, in client/eslint.config.js.
 */
import js from '@eslint/js';
import globals from 'globals';
import jsdoc from 'eslint-plugin-jsdoc';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['client', '**/node_modules', '**/coverage']),
  {
    files: ['server/**/*.ts', 'shared/**/*.ts'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      jsdoc.configs['flat/recommended-typescript-error'],
    ],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      // NFR-19: every exported function, class, type and constant needs JSDoc, as in the client.
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: true,
          require: {
            FunctionDeclaration: true,
            ArrowFunctionExpression: true,
            FunctionExpression: true,
            ClassDeclaration: true,
            MethodDefinition: true,
          },
          contexts: ['TSInterfaceDeclaration', 'TSTypeAliasDeclaration', 'VariableDeclaration'],
        },
      ],
      // TypeScript already documents return types; a @returns tag would just repeat them.
      'jsdoc/require-returns': 'off',
      // Destructured options are documented on their interface instead, as in the client.
      'jsdoc/require-param': ['error', { checkDestructuredRoots: false }],
      'jsdoc/check-param-names': ['error', { checkDestructured: false }],
      // A blank line between a comment's description and its @param tags is the team's own
      // style in several files, so either way is fine.
      'jsdoc/tag-lines': 'off',
      // Express needs some parameters it doesn't use (an error handler takes four); a leading
      // underscore marks them as unused on purpose.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Every source file gets a short @file overview (NFR-19: "every module").
    files: ['server/src/**/*.ts', 'shared/src/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'jsdoc/require-file-overview': 'error',
    },
  },
  {
    // Tests export nothing, so their small helpers only need a one-line description.
    files: ['**/*.test.ts'],
    rules: {
      'jsdoc/require-param': 'off',
    },
  },
  // Must come last: turns off ESLint rules that would fight Prettier's formatting.
  prettier,
]);
