import path from 'node:path';

import { changedAndDiskReaders } from '@tvseri.es/utils/vitestChanged';
import { vitestPools } from '@tvseri.es/utils/vitestPools';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * Unit tests run in Node by default. A test that renders React opts into the
 * browser-like environment with a `// @vitest-environment jsdom` docblock.
 * Playwright specs (e2e/) are not Vitest's.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      // `server-only` throws outside a React Server environment; tests import
      // server modules directly.
      'server-only': path.resolve(import.meta.dirname, 'test/empty.ts'),
    },
  },
  test: {
    environment: 'node',
    experimental: {
      vcsProvider: changedAndDiskReaders(import.meta.dirname, [
        'src/**/*.test.{ts,tsx}',
        'src/test/**/*.ts',
        'test/**/*.ts',
      ]),
    },
    projects: vitestPools(
      import.meta.dirname,
      ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
      [
        // Next's build utils (the proxy's matcher) resolve themselves
        // through require.main, which a vm context lacks
        'src/proxy.test.ts',
        'src/proxyMatcher.test.ts',
        'src/proxyMatcher.property.test.ts',
        'src/app/(site)/settings/connections/route.test.ts',
        // fetch's TimeoutError is a DOMException from Node's realm, which
        // the client's `instanceof Error` misses in a vm context
        'src/lib/api/client.test.ts',
      ],
    ),
    restoreMocks: true,
    setupFiles: ['./test/setup.ts'],
    // jsdom renders run past 5 s on a machine shared by parallel checks.
    // Time limits a test means are its own assertions; this only catches a
    // hang (as in apps/api).
    testTimeout: 30_000,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
