import type { User } from '@tvseri.es/schemas';
import fc from 'fast-check';

import type { TokenPayload } from '../crypto';
import type { UserCheck } from '../me';
import type { SessionState } from '../session';

/** fast-check arbitraries for the session's states, shared by its property tests */

export const tokensArb: fc.Arbitrary<TokenPayload> = fc.record({
  accessToken: fc.string(),
  expiresAt: fc.integer({ max: 4_000_000_000, min: 0 }),
  refreshToken: fc.string(),
});

export const sessionStateArb: fc.Arbitrary<SessionState> = fc.oneof(
  fc.constant({ status: 'none' as const }),
  fc.constant({ status: 'invalid' as const }),
  fc.constant({ status: 'stale' as const }),
  tokensArb.map((tokens) => ({ status: 'valid' as const, tokens })),
  fc.tuple(tokensArb, fc.string({ minLength: 1 })).map(([tokens, cookie]) => ({
    cookie,
    status: 'refreshed' as const,
    tokens,
  })),
);

/** The request facts the proxy decides on, display cookie value included */
export const factsArb = fc
  .record({
    displayCookie: fc.option(fc.string(), { nil: undefined }),
    isProtectedApi: fc.boolean(),
  })
  .map((facts) => ({
    ...facts,
    hasDisplayCookie: facts.displayCookie !== undefined,
  }));

const userArb = fc.string().map(
  (username): User => ({
    createdAt: '2024-01-01T00:00:00.000Z',
    id: 'user-1',
    role: 'user',
    username,
    version: 1,
  }),
);

export const userCheckArb: fc.Arbitrary<UserCheck> = fc.oneof(
  userArb.map((user) => ({ kind: 'user' as const, user })),
  fc.constant({ kind: 'gone' as const }),
  fc.constant({ kind: 'unknown' as const }),
);
