import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    name: 'unit',
    environment: 'jsdom',
    include: ['../../__tests__/unit/**/*.{ts,tsx}', '**/*.unit.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/*.integration.test.{ts,tsx}',
      '**/*.e2e.test.{ts,tsx}',
    ],
    setupFiles: ['../../test-setup/unit.setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      thresholds: {
        functions: 80,
        lines: 80,
        statements: 80,
        branches: 70,
      },
      exclude: [
        '**/node_modules/**',
        '**/test-setup/**',
        '**/*.config.{ts,js}',
        '**/*.test.{ts,tsx}',
        '**/app/layout.tsx',
        '**/app/global-error.tsx',
      ],
    },
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './apps/app'),
      '@/app': resolve(__dirname, './apps/app/app'),
      '@/components': resolve(__dirname, './apps/app/app/components'),
      '@repo': resolve(__dirname, './packages'),
    },
  },
});
