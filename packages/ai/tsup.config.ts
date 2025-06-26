import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['index.ts', 'lib/scanner.ts', 'lib/scoring.ts', 'lib/pdf-parser.ts'],
  outDir: 'dist',
  sourcemap: false,
  minify: false,
  dts: true,
  format: ['cjs', 'esm'],
  external: [
    'react',
    'react-dom',
    '@ai-sdk/react',
    '@ai-sdk/openai',
    'ai',
    'openai',
    'pdf2json',
  ],
});
