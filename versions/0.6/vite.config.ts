import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.PAGES_BASE ?? './',
  plugins: [react()],
  optimizeDeps: { include: ['js-interpreter'] },
  test: { include: ['src/**/*.test.ts'] },
});
