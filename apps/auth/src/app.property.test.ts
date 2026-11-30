import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { ORIGIN } from './testing/browser';
import { createTestApp } from './testing/testApp';

const SEED = { seed: 20261130 };

/** Forwarded headers anyone can send to the function URL */
const forgedArb = fc.record(
  {
    'x-forwarded-host': fc.domain(),
    'x-forwarded-port': fc.integer({ max: 65535, min: 1 }).map(String),
    'x-forwarded-proto': fc.constantFrom('http', 'https', 'ftp'),
  },
  { requiredKeys: [] },
);

describe('issuer origin: properties (auth-27)', () => {
  it('names itself from its configured origin, whatever forwarded headers say', async () => {
    const test = createTestApp();
    await fc.assert(
      fc.asyncProperty(forgedArb, async (headers) => {
        const res = await test.app.request(
          `${ORIGIN}/.well-known/oauth-authorization-server`,
          { headers },
        );
        const body = (await res.json()) as Record<string, unknown>;

        expect(body.issuer).toBe(ORIGIN);
        for (const key of [
          'authorization_endpoint',
          'jwks_uri',
          'token_endpoint',
        ]) {
          expect(String(body[key]).startsWith(`${ORIGIN}/`)).toBe(true);
        }
      }),
      { ...SEED, numRuns: 50 },
    );
  });
});
