import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Property runs pass 5 s on a machine shared by parallel checks (a
    // 2000-run zoned check did). Time limits a test means are its own
    // assertions; this only catches a hang (as in apps/web and apps/api).
    testTimeout: 30_000,
  },
});
