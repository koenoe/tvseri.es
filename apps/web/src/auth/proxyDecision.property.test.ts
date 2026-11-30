import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  afterUserCheck,
  decide,
  isProtectedApiPath,
  type ProxyDecision,
} from './proxyDecision';
import {
  factsArb,
  sessionStateArb,
  userCheckArb,
} from './testing/sessionArbitraries';

const SEED = { seed: 20261130 };

describe('decide: properties (auth-14)', () => {
  it('holds every rule of the decision table for every state and request', () => {
    fc.assert(
      fc.property(sessionStateArb, factsArb, (state, facts) => {
        const { display, response, session } = decide(state, facts);
        const { status } = state;

        // (a) only an invalid session is deleted
        expect(session === 'delete').toBe(status === 'invalid');
        // (b) only a refreshed one is set, to its new cookie
        expect(typeof session === 'object').toBe(status === 'refreshed');
        if (typeof session === 'object' && status === 'refreshed') {
          expect(session.set).toBe(state.cookie);
        }
        // (c) 401 and 503 only on a protected API
        expect(response === 'unauthorized').toBe(
          facts.isProtectedApi && (status === 'none' || status === 'invalid'),
        );
        expect(response === 'unavailable').toBe(
          facts.isProtectedApi && status === 'stale',
        );
        if (!facts.isProtectedApi) {
          expect(response).toBe('next');
        }
        // (d) a stale session keeps both cookies
        if (status === 'stale') {
          expect([session, display]).toEqual(['keep', 'keep']);
        }
        // (e) the display cookie goes with the session, or without one
        expect(display === 'delete').toBe(
          session === 'delete' || (status === 'none' && facts.hasDisplayCookie),
        );
        // (f) renewed only on refresh or when missing, with this access token
        const renews =
          status === 'refreshed' ||
          (status === 'valid' && !facts.hasDisplayCookie);
        expect(typeof display === 'object').toBe(renews);
        if (typeof display === 'object' && 'tokens' in state) {
          expect(display.renewWith).toBe(state.tokens.accessToken);
        }
      }),
      { ...SEED, numRuns: 500 },
    );
  });
});

const decisionArb: fc.Arbitrary<ProxyDecision> = fc.record({
  display: fc.oneof(
    fc.constantFrom('keep' as const, 'delete' as const),
    fc.string().map((renewWith) => ({ renewWith })),
  ),
  response: fc.constantFrom(
    'next' as const,
    'unauthorized' as const,
    'unavailable' as const,
  ),
  session: fc.oneof(
    fc.constantFrom('keep' as const, 'delete' as const),
    fc.string().map((set) => ({ set })),
  ),
});

describe('afterUserCheck: properties (auth-15)', () => {
  it('ends the session for gone, renames for user, and changes nothing for unknown', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          decisionArb,
          fc.tuple(sessionStateArb, factsArb).map(([s, f]) => decide(s, f)),
        ),
        userCheckArb,
        factsArb,
        (decision, check, facts) => {
          const after = afterUserCheck(decision, check, facts);

          if (check.kind === 'gone') {
            expect(after).toEqual({
              decision: decide({ status: 'invalid' }, facts),
              username: undefined,
            });
            expect(after.decision.session).toBe('delete');
            expect(after.decision.display).toBe('delete');
          } else if (check.kind === 'user') {
            expect(after.decision).toBe(decision);
            expect(after.username).toBe(check.user.username);
          } else {
            // an outage: never a deletion, never a name from the token
            expect(after.decision).toBe(decision);
            expect(after.username).toBe(facts.displayCookie);
          }
        },
      ),
      { ...SEED, numRuns: 300 },
    );
  });
});

/**
 * Path segments around the protected prefixes: their near misses, empty
 * segments and the like.
 */
const segmentArb = fc.oneof(
  fc.constantFrom(
    'api',
    'u',
    'me',
    'admin',
    'meX',
    'mE',
    'user',
    'admins',
    'x',
    '',
    'margaux',
    '%2F',
    '.well-known',
  ),
  fc.stringMatching(/^[a-z0-9-]{1,6}$/),
);

const pathArb = fc.oneof(
  fc.array(segmentArb, { maxLength: 5 }).map((s) => `/${s.join('/')}`),
  fc.array(segmentArb, { maxLength: 4 }).map((s) => `/api/${s.join('/')}`),
  // The edges a random draw rarely builds: an empty or missing user segment
  fc.constantFrom(
    '/api/u',
    '/api/u/',
    '/api/u//watched',
    '/api/u/x',
    '/api/me',
    '/api/me/',
    '/api/admin',
    '/api/adminx',
  ),
);

describe('isProtectedApiPath: properties (auth-11)', () => {
  it('is exactly /api/u/<segment>, /api/me or /api/admin, then the end or a slash', () => {
    fc.assert(
      fc.property(pathArb, (path) => {
        const [root, api, area, user] = path.split('/');
        const expected =
          root === '' &&
          api === 'api' &&
          (area === 'me' ||
            area === 'admin' ||
            (area === 'u' && user !== undefined && user !== ''));

        expect(isProtectedApiPath(path)).toBe(expected);
      }),
      { ...SEED, numRuns: 500 },
    );
  });
});
