import { readFileSync } from 'node:fs';
import path from 'node:path';

import fc from 'fast-check';
import { unstable_doesMiddlewareMatch as doesProxyMatch } from 'next/experimental/testing/server';
import { describe, expect, it } from 'vitest';

import { sourceFiles } from '@/test/sourceFiles';

import { SESSION_COOKIE_NAME, USER_DISPLAY_COOKIE_NAME } from './auth/cookies';
import { isProtectedApiPath } from './auth/proxyDecision';
import { config } from './proxy';

const SEED = { seed: 20261130 };
const APP_DIR = path.join(import.meta.dirname, 'app');
const API_DIR = path.join(APP_DIR, 'api');

const withSession = { [SESSION_COOKIE_NAME]: 'cookie' };
const withDisplay = { [USER_DISPLAY_COOKIE_NAME]: 'juno' };

/**
 * Every session entry point a route can import, by module: a second
 * detector beside `proxyMatcher.test.ts`'s call regex, which only sees calls
 * on an argument named `req`.
 */
const SESSION_IMPORTS = [
  /import auth\b[^;]*from '@\/auth';/,
  /import \{[^}]*\b(?:getViewer|readRouteSession|missingUser)\b[^}]*\} from '@\/auth\//,
  /import \{[^}]*\b(?:viewerRoute|ownPagesRoute|adminRoute)\b[^}]*\} from '(?:[./]*|@\/app\/api\/)handlers';/,
];

/** `app/api/u/[username]/watched/route.ts` → `/api/u/x/watched` */
const toUrl = (dir: string) =>
  `/${path
    .relative(APP_DIR, dir)
    .split(path.sep)
    .map((segment) => (segment.startsWith('[') ? 'x' : segment))
    .join('/')}`;

describe('proxy matcher: properties', () => {
  it('runs before every route that imports a session reader, or sits below a helper that does (auth-10)', () => {
    const files = sourceFiles(API_DIR);
    const readers = files.filter(
      (file) =>
        path.basename(file) !== 'handlers.ts' &&
        SESSION_IMPORTS.some((pattern) =>
          pattern.test(readFileSync(file, 'utf8')),
        ),
    );
    // A helper (`requireProfile.ts`, `forward.ts`) reads for every route
    // below its folder; a route only for itself
    const routes = files.filter(
      (file) =>
        path.basename(file) === 'route.ts' &&
        readers.some((reader) =>
          path.basename(reader) === 'route.ts'
            ? reader === file
            : file.startsWith(`${path.dirname(reader)}${path.sep}`),
        ),
    );
    const urls = routes.map((file) => toUrl(path.dirname(file)));

    expect(urls).toEqual(
      expect.arrayContaining(['/api/account/import', '/api/auth/login']),
    );
    for (const url of urls) {
      expect(doesProxyMatch({ config, cookies: withSession, url }), url).toBe(
        true,
      );
    }
  });

  it('runs on every protected API path without cookies, so it can answer 401 (auth-11)', () => {
    const segment = fc.oneof(
      fc.constantFrom('x', 'avery', 'series', '1396', 'library-ids', ''),
      fc.stringMatching(/^[a-z0-9._~-]{1,8}$/),
    );
    const protectedPath = fc
      .tuple(
        fc.oneof(
          fc.constantFrom('me', 'admin'),
          fc.stringMatching(/^[a-z0-9_-]{1,10}$/).map((user) => `u/${user}`),
        ),
        fc.array(segment, { maxLength: 4 }),
      )
      .map(([area, rest]) => ['/api', area, ...rest].join('/'))
      // Only pathnames the proxy can see: the URL parser has resolved dot
      // segments, and Next answers a repeated slash with a 308 to the
      // collapsed path before the proxy runs (resolve-routes)
      .filter(
        (url) =>
          new URL(url, 'https://www.tvseri.es').pathname === url &&
          !url.includes('//') &&
          isProtectedApiPath(url),
      );

    fc.assert(
      fc.property(protectedPath, (url) => {
        expect(doesProxyMatch({ config, url })).toBe(true);
      }),
      { ...SEED, numRuns: 300 },
    );
  });

  it('writes the cookie names in the matcher exactly as the constants (auth-12)', () => {
    const cookieKeys = config.matcher.flatMap((entry) =>
      typeof entry === 'string'
        ? []
        : entry.has
            .filter((has) => has.type === 'cookie')
            .map((has) => has.key),
    );
    expect(new Set(cookieKeys)).toEqual(
      new Set([SESSION_COOKIE_NAME, USER_DISPLAY_COOKIE_NAME]),
    );
    // The names browsers hold: changing one logs everybody out
    expect(SESSION_COOKIE_NAME).toBe('__tvseries_session');
    expect(USER_DISPLAY_COOKIE_NAME).toBe('__tvseries_user');
  });

  describe('pages (auth-13)', () => {
    const word = fc.stringMatching(/^[a-z0-9-]{1,10}$/);
    // A show or a person by id alone, which the proxy 308s to its name
    const ID_ALONE = /^\/(?:person\/)?[1-9]\d{0,7}$/;
    // Site pages: not under api, _next or a root file the matcher skips
    const pagePath = fc
      .array(word, { maxLength: 5 })
      .map((segments) => `/${segments.join('/')}`)
      .filter(
        (url) =>
          !/^\/(?:api|_next|favicon\.ico|icon\.svg|sitemap\.xml|robots\.txt)/.test(
            url,
          ),
      );
    const cookies = fc.constantFrom(withSession, withDisplay);
    const prefetch = fc.constantFrom(
      { 'next-router-prefetch': '1' },
      { purpose: 'prefetch' },
    );

    it('runs on every navigation that carries a session or display cookie', () => {
      fc.assert(
        fc.property(pagePath, cookies, (url, jar) => {
          expect(doesProxyMatch({ config, cookies: jar, url })).toBe(true);
        }),
        { ...SEED, numRuns: 200 },
      );
    });

    it('skips every prefetch of a page but a show or person by id alone', () => {
      fc.assert(
        fc.property(pagePath, cookies, prefetch, (url, jar, headers) => {
          expect(doesProxyMatch({ config, cookies: jar, headers, url })).toBe(
            ID_ALONE.test(url),
          );
        }),
        { ...SEED, numRuns: 200 },
      );
    });

    it('runs on a show or person by id alone for everyone, prefetches too, so it can 308 to the name', () => {
      const id = fc.integer({ max: 99_999_999, min: 1 }).map(String);
      const jar = fc.constantFrom({}, withSession, withDisplay);
      const headers = fc.oneof(fc.constant({}), prefetch);
      fc.assert(
        fc.property(
          fc.constantFrom('', '/person'),
          id,
          jar,
          headers,
          (base, entity, cookieJar, requestHeaders) => {
            const url = `${base}/${entity}`;
            expect(
              doesProxyMatch({
                config,
                cookies: cookieJar,
                headers: requestHeaders,
                url,
              }),
              url,
            ).toBe(true);
          },
        ),
        { ...SEED, numRuns: 200 },
      );
    });

    it('leaves an id with a leading zero or past eight digits to the page', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('', '/person'),
          fc.constantFrom('0', '01396', '123456789'),
          prefetch,
          (base, entity, headers) => {
            const url = `${base}/${entity}`;
            expect(doesProxyMatch({ config, headers, url }), url).toBe(false);
          },
        ),
        { ...SEED, numRuns: 20 },
      );
    });

    it('skips the public Stats og:image, hashed or not, but runs on the Stats page and owner-only card', () => {
      const image = fc.oneof(
        fc.constant('opengraph-image'),
        fc
          .stringMatching(/^[0-9a-z]{1,12}$/)
          .map((hash) => `opengraph-image-${hash}`),
      );
      fc.assert(
        fc.property(word, word, image, cookies, (user, year, file, jar) => {
          const page = `/u/${user}/stats/${year}`;
          expect(
            doesProxyMatch({ config, cookies: jar, url: `${page}/${file}` }),
          ).toBe(false);
          expect(
            doesProxyMatch({ config, cookies: jar, url: `${page}/card` }),
          ).toBe(true);
          expect(doesProxyMatch({ config, cookies: jar, url: page })).toBe(
            true,
          );
        }),
        { ...SEED, numRuns: 200 },
      );
    });

    it('skips the extension’s public link routes', () => {
      fc.assert(
        fc.property(word, fc.constantFrom('', '/check'), (service, end) => {
          const url = `/api/connections/${service}/link${end}`;
          expect(doesProxyMatch({ config, cookies: withSession, url })).toBe(
            false,
          );
        }),
        { ...SEED, numRuns: 50 },
      );
    });
  });
});
