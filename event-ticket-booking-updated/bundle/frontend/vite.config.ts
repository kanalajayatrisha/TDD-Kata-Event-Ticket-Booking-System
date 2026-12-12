import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// In dev, forward /api to the backend so the browser sees a single origin.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    coverage: { provider: 'v8', include: ['src/**'], exclude: ['src/main.tsx', 'src/types.ts'], reporter: ['text'] },
  },
});
