import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    name: 'unit-critical',
    environment: 'jsdom',
    globals: true,
    include: ['__tests__/unit/**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/*.spec.{ts,tsx}'],
    setupFiles: ['./test-setup/unit.setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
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
    alias: [
      { find: '@', replacement: resolve(__dirname, '.') },
      { find: '@/', replacement: resolve(__dirname, './') },
      {
        find: '@repo',
        replacement: resolve(__dirname, './packages'),
      },
    ],
  },
});
