import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { unstable_doesMiddlewareMatch as doesProxyMatch } from 'next/experimental/testing/server';
import { describe, expect, it } from 'vitest';

import { SESSION_COOKIE_NAME } from './auth/cookies';
import { config } from './proxy';

/**
 * The proxy is the only place a session is refreshed; route handlers read the
 * cookie it forwards (`auth(req)`, `getViewer(req)` are read-only). So every
 * route handler that reads the session must be in the proxy's matcher, or it
 * would see an expired token as signed out. (`unstable_doesProxyMatch` in the
 * docs is still exported as `unstable_doesMiddlewareMatch` in Next 16.4.)
 */

const API_DIR = path.join(import.meta.dirname, 'app', 'api');
// a direct read, or a handler on one of `app/api/handlers.ts`'s adapters
const READS_SESSION =
  /\b(?:auth|getViewer|readRouteSession)\(req\b|\b(?:viewerRoute|ownPagesRoute|adminRoute)\(/;
/** The adapter itself is no route */
const ADAPTER = path.join(API_DIR, 'handlers.ts');

function sessionReadingFiles(dir: string): ReadonlyArray<string> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return sessionReadingFiles(file);
    }
    return /\.tsx?$/.test(entry.name) &&
      !entry.name.includes('.test.') &&
      file !== ADAPTER &&
      READS_SESSION.test(readFileSync(file, 'utf8'))
      ? [file]
      : [];
  });
}

/** `src/app/api/u/[username]/watched/route.ts` → `/api/u/x/watched`. */
const toUrl = (file: string) =>
  `/${path
    .relative(path.join(import.meta.dirname, 'app'), path.dirname(file))
    .split(path.sep)
    .map((segment) => (segment.startsWith('[') ? 'x' : segment))
    .join('/')}`;

const withSession = { [SESSION_COOKIE_NAME]: 'cookie' };

describe('proxy matcher', () => {
  const urls = sessionReadingFiles(API_DIR).map(toUrl);

  it('finds the session-reading route handlers', () => {
    expect(urls).toEqual(
      expect.arrayContaining([
        '/api/admin/series/x/images',
        '/api/auth/login',
        '/api/connections/link-code',
        '/api/connections/x',
        '/api/me/import-status',
        '/api/me/library-ids',
        '/api/me/series/x',
        '/api/region',
        '/api/u/x/watched',
      ]),
    );
  });

  it.each(urls)('runs before %s, which reads the session', (url) => {
    expect(doesProxyMatch({ config, cookies: withSession, url })).toBe(true);
  });

  // The extension calls them without a session: nothing to refresh
  it.each([
    '/api/connections/netflix/link',
    '/api/connections/netflix/link/check',
  ])('skips the extension’s public route %s', (url) => {
    expect(doesProxyMatch({ config, cookies: withSession, url })).toBe(false);
  });

  // The extension's credentialed read: its worker's fetch carries the
  // session cookie, and Chrome documents sending it to a host-permission
  // site, not keeping a Set-Cookie that comes back. A refresh there rotates
  // the refresh token, and a rotated cookie the browser didn't keep would
  // sign the member out on their next page. So the proxy never runs: the
  // route reads the cookie as it is and answers 503 on an expired one, and
  // the extension keeps its last answer until a page has refreshed it
  it.each([
    ['a session', withSession],
    ['the display cookie', { __tvseries_user: 'juno' }],
  ])(
    'never refreshes on the extension’s /settings/connections, with %s',
    (_, cookies) => {
      expect(
        doesProxyMatch({ config, cookies, url: '/settings/connections' }),
      ).toBe(false);
      // The pages around it still do
      expect(
        doesProxyMatch({ config, cookies, url: '/settings/connected-apps' }),
      ).toBe(true);
    },
  );

  // A native app's routes carry a Bearer token, not the cookie: nothing for
  // the proxy to refresh, and each run would be a billed invocation
  it.each([
    ['a session', withSession],
    ['the display cookie', { __tvseries_user: 'juno' }],
    ['no cookie', {}],
  ])('never runs before /api/app/*, with %s', (_, cookies) => {
    for (const url of ['/api/app', '/api/app/home', '/api/app/series/1/me']) {
      expect(doesProxyMatch({ config, cookies, url })).toBe(false);
    }
  });

  // Vercel runs the proxy before its CDN cache: an image that reads no
  // session would cost a function run per signed-in view for nothing. The
  // og:image's URL carries the hash Next gives a dynamic route's image
  it.each([
    '/u/juno/stats/2025/card',
    '/u/juno/stats/2025/opengraph-image',
    '/u/juno/stats/2025/opengraph-image-1lgw4m',
  ])('skips the public Stats image %s, signed in too', (url) => {
    expect(doesProxyMatch({ config, cookies: withSession, url })).toBe(false);
    const display = { __tvseries_user: 'juno' };
    expect(doesProxyMatch({ config, cookies: display, url })).toBe(false);
  });

  it.each([
    '/u/juno/stats/2025',
    '/u/card',
    '/u/juno/stats/2025/cards',
    '/u/juno/stats/2025/opengraph-images',
  ])('still refreshes on the page %s', (url) => {
    expect(doesProxyMatch({ config, cookies: withSession, url })).toBe(true);
  });
});
