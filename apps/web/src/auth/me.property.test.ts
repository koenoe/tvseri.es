import { readFileSync } from 'node:fs';
import path from 'node:path';

import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

import { ACCOUNT_GONE } from './accountGone';
import { checkUser, isAccountGone } from './me';

const SEED = { seed: 20261130 };

const USER = {
  createdAt: '2024-01-01T00:00:00.000Z',
  id: 'user-1',
  role: 'user',
  username: 'margaux',
  version: 1,
};

const codeArb = fc.oneof(
  fc.constantFrom(undefined, 'AccountGone', 'accountgone', 'Unauthorized', ''),
  fc.string(),
);

describe('isAccountGone: properties (auth-25)', () => {
  it('is true only for an ApiError with status 401 and the AccountGone code', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.constantFrom(0, 401, 403, 404, 429, 500), fc.nat(599)),
        codeArb,
        (status, code) => {
          expect(isAccountGone(new ApiError(status, code))).toBe(
            status === 401 && code === 'AccountGone',
          );
        },
      ),
      { ...SEED, numRuns: 300 },
    );
  });

  it('is false for anything that is not an ApiError, whatever it carries', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.anything(),
          codeArb.map((code) =>
            Object.assign(new Error(code), { code, status: 401 }),
          ),
        ),
        (error) => {
          expect(isAccountGone(error)).toBe(false);
        },
      ),
      { ...SEED, numRuns: 200 },
    );
  });

  it('matches the code the API sends for a gone account', () => {
    const middleware = readFileSync(
      path.join(import.meta.dirname, '../../../api/src/middleware/auth.ts'),
      'utf8',
    );
    const codes = [
      ...middleware.matchAll(
        /new HTTPException\(401, \{\s*message: '([^']+)',?\s*\}\)/g,
      ),
    ].map(([, code]) => code);

    expect(ACCOUNT_GONE).toBe('AccountGone');
    expect(codes).toContain(ACCOUNT_GONE);
  });
});

/** What `GET /me` can answer, and the check each answer must give */
const answerArb = fc.oneof(
  fc.constant({ expected: 'user', reply: { body: USER, status: 200 } }),
  fc.constant({
    expected: 'gone',
    reply: { body: { message: 'AccountGone', status: 401 }, status: 401 },
  }),
  fc
    .record({
      body: fc.oneof(
        fc.record({ message: codeArb.filter((c) => c !== 'AccountGone') }),
        fc.constant({}),
        fc.constant(null),
      ),
      status: fc.constantFrom(400, 401, 403, 404, 409, 429, 500, 502, 503),
    })
    .map((reply) => ({ expected: 'unknown', reply })),
  fc
    .record({ message: fc.constant('AccountGone') })
    .chain((body) =>
      fc
        .constantFrom(400, 403, 404, 500, 503)
        .map((status) => ({ expected: 'unknown', reply: { body, status } })),
    ),
  // A 200 that isn't a user
  fc.constant({ expected: 'unknown', reply: { body: { id: 1 }, status: 200 } }),
  fc.constant({ expected: 'unknown', reply: null }),
);

describe('checkUser: properties (auth-25)', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', 'https://api.test');
    vi.stubEnv('API_KEY', 'key');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  it('is gone only on the AccountGone 401; every other failure is unknown', async () => {
    await fc.assert(
      fc.asyncProperty(answerArb, async ({ expected, reply }) => {
        vi.stubGlobal(
          'fetch',
          vi.fn(async () => {
            if (!reply) {
              throw new TypeError('fetch failed');
            }
            return Response.json(reply.body, { status: reply.status });
          }),
        );
        const check = await checkUser('access-1');
        expect(check.kind).toBe(expected);
      }),
      { ...SEED, numRuns: 150 },
    );
  });
});
