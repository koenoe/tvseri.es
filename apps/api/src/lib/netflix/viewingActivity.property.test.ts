import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cookieJar } from '@/lib/connections/jar';

import { openSession, SITE } from './viewingActivity';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

afterEach(() => {
  vi.unstubAllGlobals();
});

const JAR = [
  {
    domain: '.netflix.com',
    expiresDate: null,
    httpOnly: true,
    name: 'NetflixId',
    path: '/',
    sameSite: null,
    secure: true,
    value: 'session-value',
  },
];

const hopArb = fc.record({
  host: fc.constantFrom(
    'www.netflix.com',
    'netflix.com',
    'help.netflix.com',
    'netflix.com.evil.example',
    'evilnetflix.com',
    'example.com',
  ),
  https: fc.boolean(),
  path: fc.constantFrom('/browse', '/gb/login', '/login?next=x', '/elsewhere'),
});

const isNetflix = (url: URL) =>
  url.protocol === 'https:' &&
  (url.hostname === 'netflix.com' || url.hostname.endsWith('.netflix.com'));

describe('opening a Netflix session (property)', () => {
  it('sends the jar only to Netflix’s own https hosts, wherever /browse redirects', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(hopArb, { maxLength: 4 }), async (hops) => {
        const sent: Array<Readonly<{ cookie: string | null; url: URL }>> = [];
        vi.stubGlobal(
          'fetch',
          async (input: string | URL, init?: RequestInit) => {
            const url = new URL(String(input));
            sent.push({
              cookie: new Headers(init?.headers).get('cookie'),
              url,
            });
            const next = hops[sent.length - 1];
            return next
              ? new Response(null, {
                  headers: {
                    location: `${next.https ? 'https' : 'http'}://${next.host}${next.path}`,
                  },
                  status: 302,
                })
              : new Response(
                  '<script>netflix = {"BUILD_IDENTIFIER":"v1","guid":"PROFILEGUID00000001"};</script>',
                  { headers: { 'content-type': 'text/html' } },
                );
          },
        );
        const opened = await openSession(cookieJar(JAR, SITE));
        for (const { cookie, url } of sent) {
          if (cookie) {
            expect(isNetflix(url)).toBe(true);
          }
        }
        const firstOff = hops.findIndex(
          (hop) =>
            !isNetflix(
              new URL(`${hop.https ? 'https' : 'http'}://${hop.host}`),
            ),
        );
        const firstLogin = hops.findIndex((hop) => /login/.test(hop.path));
        if (
          firstOff !== -1 &&
          firstOff <= 2 &&
          (firstLogin === -1 || firstOff <= firstLogin)
        ) {
          expect(opened).toEqual({ ok: false, reason: 'changed' });
        } else if (firstLogin !== -1 && firstLogin <= 2) {
          // Netflix's own sign-in page is its word that the session is gone
          expect(opened).toEqual({ ok: false, reason: 'signed-out' });
        } else if (hops.length <= 3) {
          expect(opened.ok).toBe(true);
        }
      }),
    );
  });
});
