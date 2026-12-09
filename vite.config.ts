import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.PAGES_BASE ?? '/sort-arena/',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
});
