import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cookieJar, secretFromCookies } from '@/lib/connections/jar';

import { netflixReader } from './reader';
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

/**
 * Past bugs 0829e8d22 and 8556d35cb: on a shared account the page names the
 * account (`guid`) before the profile on screen (`userGuid`). Read by the
 * first guid, every member was linked as the account owner; read by either,
 * a browser on Beth's profile wrote her history into Alex's.
 */
describe('a Netflix sync’s profile (property)', () => {
  const OWNER = 'OWNERGUID000000001';
  const ON_SCREEN = 'BETHGUID0000000002';
  const OTHER = 'OTHERGUID00000003';

  it('import-46: reads a history only on the profile on screen: the linked one, never the account’s or another guid on the page', async () => {
    await fc.assert(
      fc.asyncProperty(
        // The page's guids, in any order: the profile on screen always
        fc.shuffledSubarray([
          ['guid', OWNER],
          ['profileGuid', OTHER],
        ] as const),
        fc.nat(),
        fc.constantFrom(OWNER, ON_SCREEN, OTHER),
        async (others, at, linked) => {
          const fields: Array<readonly [string, string]> = [...others];
          fields.splice(at % (fields.length + 1), 0, ['userGuid', ON_SCREEN]);
          const userInfo = Object.fromEntries([
            ['BUILD_IDENTIFIER', 'v1'],
            ...fields,
          ]);
          vi.stubGlobal(
            'fetch',
            async () =>
              new Response(
                `<script>netflix = ${JSON.stringify(userInfo)};</script>`,
                { headers: { 'content-type': 'text/html' } },
              ),
          );
          const opened = await netflixReader.open(
            secretFromCookies(JAR),
            linked,
          );
          expect(opened.ok).toBe(linked === ON_SCREEN);
          if (!opened.ok) {
            expect(opened.reason).toBe('profile-changed');
          }
        },
      ),
      {
        // The shared account's page, as both bugs met it: the account's guid
        // first, then the profile on screen, linked as the owner or as Beth
        examples: [
          [[['guid', OWNER]], 1, OWNER],
          [[['guid', OWNER]], 1, ON_SCREEN],
        ],
      },
    );
  });
});
