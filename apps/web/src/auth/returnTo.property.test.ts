import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { loginHref } from './loginHref';
import { toSafeReturnTo } from './returnTo';

const SEED = { seed: 20261130 };

/**
 * Return paths built from the characters open-redirect tricks are made of:
 * slashes both ways, whitespace the URL parser drops, dots, `@`, `:`, the
 * query and hash marks and percent escapes.
 */
const trickyPathArb = fc
  .array(
    fc.oneof(
      fc.constantFrom(
        '/',
        '//',
        '/./',
        '/../',
        '/\\',
        '\\',
        '\t',
        '\n',
        '\r',
        '.',
        '..',
        '@',
        ':',
        '?',
        '#',
        '%',
        '%2f',
        '%5c',
        '%2e',
        ' ',
        'evil.com',
        'http:',
        'javascript:',
      ),
      fc.stringMatching(/^[a-z0-9]{1,4}$/),
    ),
    { maxLength: 10 },
  )
  .map((parts) => parts.join(''));

const valueArb = fc.oneof(
  { arbitrary: trickyPathArb.map((path) => `/${path}`), weight: 5 },
  trickyPathArb,
  fc.string(),
  fc.anything(),
);

const baseArb = fc.constantFrom(
  'https://www.tvseri.es',
  'http://localhost:3000',
  'https://www.pr-12.dev.tvseri.es/some/page?x=1',
);

describe('toSafeReturnTo: properties (auth-22)', () => {
  it('always returns a same-origin path that is never protocol-relative', () => {
    fc.assert(
      fc.property(valueArb, baseArb, (value, base) => {
        const safe = toSafeReturnTo(value);

        expect(safe.startsWith('/')).toBe(true);
        expect(safe.startsWith('//')).toBe(false);
        expect(safe.startsWith('/\\')).toBe(false);
        expect(new URL(safe, base).origin).toBe(new URL(base).origin);
      }),
      { ...SEED, numRuns: 1000 },
    );
  });

  // What the browser goes to: no tab, newline, backslash or dot segment it
  // would rewrite (an invalid escape such as `%` passes through unchanged)
  it('returns a path already in the URL parser’s normal form', () => {
    fc.assert(
      fc.property(valueArb, (value) => {
        const safe = toSafeReturnTo(value);
        const url = new URL(safe, 'http://localhost');
        expect(`${url.pathname}${url.search}${url.hash}`).toBe(safe);
      }),
      { numRuns: 500, seed: SEED.seed },
    );
  });

  it('is idempotent', () => {
    fc.assert(
      fc.property(valueArb, (value) => {
        const safe = toSafeReturnTo(value);
        expect(toSafeReturnTo(safe)).toBe(safe);
      }),
      { ...SEED, numRuns: 1000 },
    );
  });

  it('is / for anything that is not a string starting with /', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.anything().filter((value) => typeof value !== 'string'),
          fc.string().filter((value) => !value.startsWith('/')),
        ),
        (value) => {
          expect(toSafeReturnTo(value)).toBe('/');
        },
      ),
      { ...SEED, numRuns: 300 },
    );
  });

  it('keeps a plain path, its query and hash as they are', () => {
    const plain = fc.stringMatching(/^(?:\/[a-z0-9-]{1,8}){0,4}$/);
    const query = fc.stringMatching(/^(?:\?[a-z]{1,4}=[a-z0-9]{0,4})?$/);
    const hash = fc.stringMatching(/^(?:#[a-z0-9]{1,6})?$/);
    fc.assert(
      fc.property(plain, query, hash, (path, search, fragment) => {
        const value = `${path || '/'}${search}${fragment}`;
        expect(toSafeReturnTo(value)).toBe(value);
      }),
      { ...SEED, numRuns: 300 },
    );
  });
});

describe('loginHref: properties (auth-22)', () => {
  it('carries exactly the safe return path to the login route', () => {
    fc.assert(
      fc.property(valueArb, baseArb, (value, base) => {
        const url = new URL(loginHref(value), base);

        expect(url.origin).toBe(new URL(base).origin);
        expect(url.pathname).toBe('/api/auth/login');
        expect(url.searchParams.get('returnTo')).toBe(toSafeReturnTo(value));
      }),
      { ...SEED, numRuns: 500 },
    );
  });
});
