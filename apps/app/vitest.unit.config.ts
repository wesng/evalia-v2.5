import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    name: 'unit',
    environment: 'jsdom',
    globals: true,
    include: [
      '**/*.unit.test.{ts,tsx}',
      '**/__tests__/unit/**/*.{ts,tsx}',
      '../../__tests__/unit/**/*.{ts,tsx}',
    ],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/*.integration.test.{ts,tsx}',
      '**/*.e2e.test.{ts,tsx}',
      '**/*.visual.test.{ts,tsx}',
    ],
    setupFiles: ['../../test-setup/unit.setup.ts'],
    reporters: process.env.CI ? ['json', 'default'] : ['default'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      thresholds: {
        functions: 90,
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
        '**/.next/**',
        '**/coverage/**',
        '**/dist/**',
      ],
      skipFull: true,
    },
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './'),
      '@/app': resolve(__dirname, './app'),
      '@/components': resolve(__dirname, './app/components'),
      '@repo': resolve(__dirname, '../../packages'),
    },
  },
});
