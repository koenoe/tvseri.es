import type { ConnectionCookie } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  cookieJar,
  cookiesFromSecret,
  jarHeader,
  mergeSetCookies,
  secretFromCookies,
} from './jar';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const NOW = Date.parse('2026-11-19T12:00:00Z');
const SITE = 'service.example';

/** Domains on the site, and look-alikes that only end the same way */
const domainArb = fc.constantFrom(
  SITE,
  `.${SITE}`,
  `www.${SITE}`,
  `.auth.${SITE}`,
  `.WWW.Service.Example`,
  `x${SITE}`,
  `.evil${SITE}`,
  `${SITE}.evil.example`,
  `.other.example`,
);

const tokenArb = fc.string({
  maxLength: 6,
  minLength: 1,
  unit: fc.constantFrom(...'abcXYZ019_-'.split('')),
});

const cookieArb = (name: fc.Arbitrary<string>) =>
  fc.record({
    domain: domainArb,
    expiresDate: fc.option(fc.integer(), { nil: null }),
    httpOnly: fc.boolean(),
    name,
    path: fc.constantFrom('/', '/a'),
    sameSite: fc.option(fc.constantFrom('lax', 'strict', 'none'), {
      nil: null,
    }),
    secure: fc.boolean(),
    value: tokenArb,
  });

/** A jar with one cookie per name, as a browser's jar for one site holds */
const jarArb = fc.uniqueArray(cookieArb(tokenArb), {
  maxLength: 6,
  selector: (cookie) => cookie.name,
});

/** The site's labels end the domain's labels: on the site or a subdomain */
const onSite = (domain: string) => {
  const labels = domain.toLowerCase().split('.').filter(Boolean);
  const site = SITE.split('.');
  return (
    labels.length >= site.length &&
    site.every(
      (label, at) => labels[labels.length - site.length + at] === label,
    )
  );
};

describe('jarHeader (property)', () => {
  it('sends exactly the cookies of the site and its subdomains, never a look-alike', () => {
    fc.assert(
      fc.property(jarArb, (cookies) => {
        const sent = jarHeader(cookies, SITE);
        const expected = cookies
          .filter((cookie) => onSite(cookie.domain))
          .map((cookie) => `${cookie.name}=${cookie.value}`);
        expect(sent === '' ? [] : sent.split('; ')).toEqual(expected);
      }),
    );
  });
});

/** A `Set-Cookie` line: its name, value and attributes, and what it means */
const lineArb = fc
  .record({
    domain: fc.option(fc.constantFrom(SITE, `auth.${SITE}`), { nil: null }),
    expiry: fc.constantFrom(
      'none',
      'max-age-future',
      'max-age-zero',
      'max-age-past',
      'expires-future',
      'expires-past',
      // Both: Max-Age wins, in either order
      'max-age-zero-expires-future',
      'expires-future-max-age-zero',
      'max-age-future-expires-past',
      'expires-past-max-age-future',
    ),
    flags: fc.subarray(['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/a']),
    name: fc.constantFrom<string>('a', 'b', 'c', 'session'),
    value: tokenArb,
  })
  .map((line) => {
    const future = `Expires=${new Date(NOW + 86_400_000).toUTCString()}`;
    const past = `Expires=${new Date(NOW - 86_400_000).toUTCString()}`;
    const expiry = {
      'expires-future': [future],
      'expires-future-max-age-zero': [future, 'Max-Age=0'],
      'expires-past': [past],
      'expires-past-max-age-future': [past, 'Max-Age=3600'],
      'max-age-future': ['Max-Age=3600'],
      'max-age-future-expires-past': ['Max-Age=3600', past],
      'max-age-past': ['Max-Age=-1'],
      'max-age-zero': ['Max-Age=0'],
      'max-age-zero-expires-future': ['Max-Age=0', future],
      none: [],
    }[line.expiry];
    const parts = [
      `${line.name}=${line.value}`,
      ...(line.domain ? [`Domain=${line.domain}`] : []),
      ...expiry,
      ...line.flags,
    ];
    return {
      expired: [
        'expires-past',
        'max-age-past',
        'max-age-zero',
        'max-age-zero-expires-future',
        'expires-future-max-age-zero',
      ].includes(line.expiry),
      name: line.name,
      text: parts.join('; '),
      value: line.value,
    };
  });

describe('mergeSetCookies (property)', () => {
  it('leaves a jar as it was when there are no lines', () => {
    fc.assert(
      fc.property(jarArb, (cookies) => {
        expect(mergeSetCookies(cookies, [], `.${SITE}`, NOW)).toEqual(cookies);
        // Nothing renewed: the stored secret stays as it was
        const jar = cookieJar(cookies, SITE);
        jar.renew([]);
        expect(jar.renewed()).toBe(false);
        expect(jar.cookies()).toBe(cookies);
      }),
    );
  });

  it('renews a cookie by name, removes it when expired, and keeps the rest', () => {
    fc.assert(
      fc.property(
        jarArb,
        fc.array(lineArb, { maxLength: 6 }),
        (cookies, lines) => {
          const merged = mergeSetCookies(
            cookies,
            lines.map(({ text }) => text),
            `.${SITE}`,
            NOW,
          );
          const names = merged.map(({ name }) => name);
          expect(new Set(names).size).toBe(names.length);
          const lastFor = new Map(lines.map((line) => [line.name, line]));
          for (const cookie of cookies) {
            if (!lastFor.has(cookie.name)) {
              expect(merged).toContainEqual(cookie);
            }
          }
          for (const [name, line] of lastFor) {
            const kept = merged.find((cookie) => cookie.name === name);
            if (line.expired) {
              expect(kept).toBeUndefined();
            } else {
              expect(kept?.value).toBe(line.value);
            }
          }
        },
      ),
    );
  });

  // The same cookies; their order (the header's order) may differ when a
  // line expires a cookie a later line sets again
  it('gives the same jar when the same lines are merged twice', () => {
    const byName = (jar: ReadonlyArray<ConnectionCookie>) =>
      [...jar].sort((a, b) => a.name.localeCompare(b.name));
    fc.assert(
      fc.property(
        jarArb,
        fc.array(lineArb, { maxLength: 6 }),
        (cookies, lines) => {
          const texts = lines.map(({ text }) => text);
          const once = mergeSetCookies(cookies, texts, `.${SITE}`, NOW);
          expect(byName(mergeSetCookies(once, texts, `.${SITE}`, NOW))).toEqual(
            byName(once),
          );
        },
      ),
    );
  });

  it('a jar that renews sends the renewed values on its site only', () => {
    fc.assert(
      fc.property(
        jarArb,
        fc.array(lineArb, { maxLength: 4, minLength: 1 }),
        (cookies, lines) => {
          const jar = cookieJar(cookies, SITE);
          jar.renew(lines.map(({ text }) => text));
          expect(jar.renewed()).toBe(true);
          expect(jar.header()).toBe(jarHeader(jar.cookies(), SITE));
          for (const cookie of jar.cookies()) {
            if (
              jar
                .header()
                .split('; ')
                .includes(`${cookie.name}=${cookie.value}`)
            ) {
              expect(onSite(cookie.domain)).toBe(true);
            }
          }
        },
      ),
    );
  });
});

/** Any cookie the stored jar's schema takes */
const storedCookieArb: fc.Arbitrary<ConnectionCookie> = fc.record({
  domain: fc.string({ maxLength: 253 }),
  expiresDate: fc.option(fc.integer(), { nil: null }),
  httpOnly: fc.boolean(),
  name: fc.string({ maxLength: 256 }),
  path: fc.string({ maxLength: 40 }),
  sameSite: fc.option(fc.string({ maxLength: 32 }), { nil: null }),
  secure: fc.boolean(),
  value: fc.string({ maxLength: 200 }),
});

describe('the stored secret (property)', () => {
  it('reads back exactly the cookies it was made from', () => {
    fc.assert(
      fc.property(fc.array(storedCookieArb, { maxLength: 5 }), (cookies) => {
        expect(cookiesFromSecret(secretFromCookies(cookies))).toEqual(cookies);
      }),
      { numRuns: 150 },
    );
  });
});
