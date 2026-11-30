import fc from 'fast-check';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import auth from './index';
import isLocalWithoutSecret from './localWithoutSecret';
import { getViewer } from './viewer';

const cookieStore = vi.hoisted(() => ({
  delete: vi.fn(),
  get: vi.fn(() => ({ name: '__tvseries_session', value: 'set-by-sst-dev' })),
  set: vi.fn(),
}));
vi.mock('next/headers', () => ({ cookies: async () => cookieStore }));

const SEED = { seed: 20261130 };

const nodeEnvArb = fc.constantFrom(
  'production',
  'development',
  'test',
  undefined,
);
const secretArb = fc.oneof(
  fc.constantFrom(undefined, ''),
  fc.string({ minLength: 1 }),
);

describe('isLocalWithoutSecret: properties (auth-18)', () => {
  it('is true exactly outside production without a secret', () => {
    fc.assert(
      fc.property(nodeEnvArb, secretArb, (nodeEnv, secret) => {
        vi.stubEnv('NODE_ENV', nodeEnv);
        vi.stubEnv('SECRET_KEY', secret);
        expect(isLocalWithoutSecret()).toBe(
          nodeEnv !== 'production' && !secret,
        );
        if (nodeEnv === 'production') {
          expect(isLocalWithoutSecret()).toBe(false);
        }
        vi.unstubAllEnvs();
      }),
      { ...SEED, numRuns: 60 },
    );
  });

  it('then auth() and getViewer() are signed out and touch no cookie', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('development', 'test'),
        fc.constantFrom(undefined, ''),
        async (nodeEnv, secret) => {
          vi.stubEnv('NODE_ENV', nodeEnv);
          vi.stubEnv('SECRET_KEY', secret);
          const req = new NextRequest('http://localhost:3100/api/region', {
            headers: { cookie: '__tvseries_session=set-by-sst-dev' },
          });

          const empty = { accessToken: null, expiresAt: null, user: null };
          await expect(auth()).resolves.toEqual(empty);
          await expect(auth(req)).resolves.toEqual(empty);
          await expect(getViewer()).resolves.toBeNull();
          await expect(getViewer(req)).resolves.toBeNull();
          expect(cookieStore.set).not.toHaveBeenCalled();
          expect(cookieStore.delete).not.toHaveBeenCalled();
          vi.unstubAllEnvs();
        },
      ),
      { ...SEED, numRuns: 8 },
    );
  });
});
