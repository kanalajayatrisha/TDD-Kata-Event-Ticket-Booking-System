import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { BCRYPT_ROUNDS: '4' }, // cheap hashing keeps the suite fast
    include: ['tests/**/*.test.ts'],
    coverage: { provider: 'v8', include: ['src/**'], exclude: ['src/server.ts'], reporter: ['text', 'html'] },
  },
});
