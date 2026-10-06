import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default defineConfig([
  { ignores: ['dist/**', 'node_modules/**', 'src/scripts/**', 'src/styles/**'] },
  {
    files: [
      'src/**/*.{ts,tsx}',
      'server/**/*.ts',
      'api/**/*.ts',
      'scripts/**/*.ts',
      'vite.config.ts',
    ],
    extends: [js.configs.recommended, tseslint.configs.recommended, prettier],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/scripts/**', '**/*.html', '**/styles/**'],
              message:
                'Código React não deve importar o legado. Migre a responsabilidade para serviços ou utilitários TypeScript.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@neondatabase/serverless',
              message: 'O driver do banco é exclusivo do servidor.',
            },
            { name: 'jose', message: 'A verificação de identidade fica no servidor.' },
          ],
          patterns: [
            {
              group: ['**/scripts/**', '**/*.html', '**/styles/**', '**/server/**', '**/api/**'],
              message: 'O frontend deve consumir serviços HTTP, sem importar servidor ou legado.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.tsx'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
]);
