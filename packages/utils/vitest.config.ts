import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Linked SST resources for tests (sst reads SST_RESOURCES_JSON)
    env: {
      SST_RESOURCES_JSON: JSON.stringify({
        ConnectionsKey: { keyId: 'test-connections-key' },
        EmailSender: { sender: 'example.com' },
      }),
    },
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Property runs pass 5 s on a machine shared by parallel checks (a
    // 2000-run zoned check did). Time limits a test means are its own
    // assertions; this only catches a hang (as in apps/web and apps/api).
    testTimeout: 30_000,
  },
});
