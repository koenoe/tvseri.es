import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

const stage = vi.hoisted(() => ({ name: 'production' }));
vi.mock('sst', () => ({
  Resource: {
    get App() {
      return { stage: stage.name };
    },
  },
}));

const SEED = { seed: 20261130 };

/** clients.ts reads its settings on load: a fresh copy per environment */
async function load(env: Readonly<Record<string, string | undefined>>) {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) {
    vi.stubEnv(key, value);
  }
  return import('./clients');
}

describe('the auth pages’ site links: properties (auth-36)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('point at the local Next server under sst dev, otherwise at www on the stage’s domain', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.domain(),
        fc.constantFrom('production', 'pr-12', 'koen'),
        fc.constantFrom('true', 'false', '1', '', undefined),
        async (domain, stageName, sstDev) => {
          stage.name = stageName;
          const { CLIENT_ORIGINS, ISSUER_ORIGIN, SITE_URL } = await load({
            BASE_DOMAIN: domain,
            SST_DEV: sstDev,
          });

          expect(SITE_URL).toBe(
            sstDev === 'true'
              ? 'http://localhost:3000'
              : `https://www.${domain}`,
          );
          expect(ISSUER_ORIGIN).toBe(`https://auth.${domain}`);
          // The pages' form targets: local servers only off production
          expect(CLIENT_ORIGINS).toEqual([
            `https://dashboard.${domain}`,
            `https://www.${domain}`,
            ...(stageName === 'production'
              ? []
              : ['http://localhost:*', 'http://127.0.0.1:*']),
          ]);
        },
      ),
      { ...SEED, numRuns: 30 },
    );
  });
});
