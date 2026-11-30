import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { failureOf, getJson, getText, retryAfterSeconds } from './http';
import { cookieJar } from './jar';
import type { ReadFailure } from './reader';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

const NOW = Date.parse('2026-11-19T12:00:00Z');
const HOME = 'https://www.service.example/history';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A value a header can hold at all (no NUL, CR or LF) */
const headersWith = (value: string): Headers | null => {
  try {
    return new Headers({ 'retry-after': value });
  } catch {
    return null;
  }
};

describe('retryAfterSeconds (property)', () => {
  it('takes any count of seconds, clamped to a minute to an hour', () => {
    fc.assert(
      fc.property(fc.nat({ max: 10_000_000 }), (seconds) => {
        const headers = new Headers({ 'retry-after': String(seconds) });
        expect(retryAfterSeconds(headers, NOW)).toBe(
          Math.min(3600, Math.max(60, seconds)),
        );
      }),
    );
  });

  it('takes any HTTP date, read against now, clamped to a minute to an hour', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 3 * 86_400, min: -3 * 86_400 }),
        (offset) => {
          const at = new Date(NOW + offset * 1000).toUTCString();
          const headers = new Headers({ 'retry-after': at });
          const expected = Math.min(3600, Math.max(60, offset));
          expect(retryAfterSeconds(headers, NOW)).toBe(expected);
        },
      ),
    );
  });

  it('is in [60, 3600] for anything it can read, and null for anything else', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (value) => {
        const headers = headersWith(value);
        fc.pre(headers !== null);
        const read = retryAfterSeconds(headers as Headers, NOW);
        const trimmed = (headers as Headers).get('retry-after')?.trim() ?? '';
        const readable =
          trimmed !== '' &&
          (/^\d+$/.test(trimmed) || !Number.isNaN(Date.parse(trimmed)));
        if (readable) {
          expect(read).toBeGreaterThanOrEqual(60);
          expect(read).toBeLessThanOrEqual(3600);
        } else {
          expect(read).toBeNull();
        }
      }),
    );
  });
});

/** Any way a request can fail that passes: the service is busy, not broken */
type Fault = 'reset' | 'timeout' | 'torn' | Readonly<{ status: number }>;

const faultArb: fc.Arbitrary<Fault> = fc.oneof(
  fc.constantFrom<Fault>('reset', 'timeout', 'torn'),
  fc
    .constantFrom(429, 500, 502, 503, 504, 520, 599)
    .map((status) => ({ status })),
);

const answerOf = (fault: Fault, retryAfter: string | null): Response => {
  if (fault === 'reset') {
    throw new TypeError('fetch failed', {
      cause: Object.assign(new Error('read ECONNRESET'), {
        code: 'ECONNRESET',
      }),
    });
  }
  if (fault === 'timeout') {
    throw new DOMException('The operation timed out.', 'TimeoutError');
  }
  if (fault === 'torn') {
    return new Response(
      new ReadableStream({
        start: (controller) => controller.error(new Error('timed out')),
      }),
      { headers: { 'content-type': 'application/json' } },
    );
  }
  return new Response('busy', {
    headers: retryAfter === null ? {} : { 'retry-after': retryAfter },
    status: fault.status,
  });
};

/** Serves the faults in turn, the last again for any request after them */
const serving = (faults: ReadonlyArray<Fault>, retryAfter: string | null) => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    calls.push(String(input));
    const fault = faults[Math.min(calls.length - 1, faults.length - 1)];
    return answerOf(fault as Fault, retryAfter);
  });
  return calls;
};

describe('a transient failure (property)', () => {
  it('is unavailable after at most one quick retry: never changed, never signed out', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(faultArb, { maxLength: 2, minLength: 2 }),
        fc.option(fc.constantFrom('0', '2', '120', '86400'), { nil: null }),
        fc.boolean(),
        async (faults, retryAfter, json) => {
          const calls = serving(faults, retryAfter);
          const read = json
            ? await getJson(HOME, {}, { redirect: () => 'follow' })
            : await getText(HOME, {}, { redirect: () => 'follow' });
          expect(read.ok).toBe(false);
          const failure = read as ReadFailure;
          expect(failure.reason).toBe('unavailable');
          // One quick retry, only for a failure that passes in seconds: no
          // answer, or a proxy's refusal that asks for no longer a wait
          const [first] = faults;
          const quick =
            typeof first === 'string' ||
            ([502, 503, 504].includes(first?.status ?? 0) &&
              Number(retryAfter ?? 0) <= 3);
          expect(calls).toHaveLength(quick ? 2 : 1);
          if (failure.retryAfterSeconds !== undefined) {
            expect(failure.retryAfterSeconds).toBeGreaterThanOrEqual(60);
            expect(failure.retryAfterSeconds).toBeLessThanOrEqual(3600);
          }
        },
      ),
      { numRuns: 120 },
    );
  });

  it('is signed out only on a status the service names as its word on the session', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 599, min: 400 }),
        fc.option(fc.subarray([401, 403]), { nil: undefined }),
        (status, signedOutOn) => {
          const failure = failureOf(
            { headers: new Headers(), status },
            { signedOutOn },
          );
          if (failure.reason === 'signed-out') {
            expect(signedOutOn ?? [401]).toContain(status);
          }
          if (status === 429 || status >= 500) {
            expect(failure.reason).toBe('unavailable');
          }
        },
      ),
    );
  });
});

const OWN_HOSTS = ['www.service.example', 'auth.service.example'];
const hostArb = fc.constantFrom(
  ...OWN_HOSTS,
  'evil.example',
  'service.example.evil.example',
  'xservice.example',
);
const locationArb = fc.oneof(
  // Mostly hops the caller allows, so chains past the limit are common
  {
    arbitrary: fc.record({
      host: fc.constantFrom(...OWN_HOSTS),
      https: fc.constant(true),
      path: fc.constantFrom('/a', '/signin', '/history?x=1'),
    }),
    weight: 4,
  },
  {
    arbitrary: fc.record({
      host: hostArb,
      https: fc.boolean(),
      path: fc.constantFrom('/a', '/signin', '/history?x=1'),
    }),
    weight: 1,
  },
);

describe('redirects (property)', () => {
  it('are followed only where the caller allows, at most three hops, and mean only what the caller says', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(locationArb, { maxLength: 6, minLength: 1 }),
        async (hops) => {
          const asked: URL[] = [];
          vi.stubGlobal('fetch', async (input: string | URL | Request) => {
            asked.push(new URL(String(input)));
            const next = hops[asked.length - 1];
            if (!next) {
              return new Response('done');
            }
            return new Response(null, {
              headers: {
                location: `${next.https ? 'https' : 'http'}://${next.host}${next.path}`,
              },
              status: 302,
            });
          });
          const refused: ReadFailure = { ok: false, reason: 'changed' };
          const read = await getText(
            HOME,
            {},
            {
              redirect: (location) =>
                location.protocol === 'https:' &&
                OWN_HOSTS.includes(location.hostname)
                  ? 'follow'
                  : refused,
            },
          );
          // Every request after the first went to an allowed host
          for (const url of asked.slice(1)) {
            expect(url.protocol).toBe('https:');
            expect(OWN_HOSTS).toContain(url.hostname);
          }
          expect(asked.length).toBeLessThanOrEqual(4);
          const firstRefused = hops.findIndex(
            (hop) => !hop.https || !OWN_HOSTS.includes(hop.host),
          );
          if (firstRefused !== -1 && firstRefused <= 3) {
            expect(read).toBe(refused);
          } else if (hops.length > 3) {
            expect(read).toEqual({ ok: false, reason: 'read-failed' });
          } else {
            expect(read).toEqual({ ok: true, text: 'done' });
          }
        },
      ),
    );
  });
});

/** A cookie as a link might have stored it before cookies were checked */
const anyCookie = fc.record({
  domain: fc.constant('.service.example'),
  expiresDate: fc.constant(null),
  httpOnly: fc.boolean(),
  name: fc.string({ maxLength: 8, minLength: 1, unit: 'binary' }),
  path: fc.constant('/'),
  sameSite: fc.constant(null),
  secure: fc.boolean(),
  value: fc.string({ maxLength: 12, unit: 'binary' }),
});

describe('building a request (property)', () => {
  it('never throws, nor lets a cookie out in an error, whatever the jar holds', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(anyCookie, { maxLength: 3, minLength: 1 }),
        async (cookies) => {
          vi.stubGlobal('fetch', async () => new Response('fine'));
          const jar = cookieJar(cookies, 'service.example');
          const read = await getText(
            HOME,
            {},
            { jar, redirect: () => 'follow' },
          );
          expect(
            read.ok || (read as ReadFailure).reason === 'unavailable',
          ).toBe(true);
        },
      ),
    );
  });
});
