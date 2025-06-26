import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'integration',
    environment: 'node',
    globals: true,
    include: [
      '**/*.integration.test.{ts,tsx}',
      '**/__tests__/integration/**/*.{ts,tsx}',
      '../../__tests__/integration/**/*.{ts,tsx}',
    ],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/*.unit.test.{ts,tsx}',
      '**/*.e2e.test.{ts,tsx}',
    ],
    setupFiles: ['../../test-setup/integration.setup.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json'],
      thresholds: {
        functions: 80,
        lines: 70,
        statements: 70,
      },
      include: ['**/app/api/**/*.ts', '**/lib/**/*.ts'],
      exclude: [
        '**/node_modules/**',
        '**/test-setup/**',
        '**/*.config.{ts,js}',
        '**/*.test.{ts,tsx}',
        '**/.next/**',
        '**/coverage/**',
      ],
    },
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './'),
      '@/app': resolve(__dirname, './app'),
      '@repo': resolve(__dirname, '../../packages'),
    },
  },
});
