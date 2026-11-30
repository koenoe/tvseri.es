import {
  CACHE_LIFE,
  type CacheLifeProfile,
  cacheControlHeader,
} from '@tvseri.es/constants';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  cacheHeader,
  dayBuildCacheControl,
  isPrivateCacheControl,
  isSharedCacheControl,
  PARTIAL_CACHE_CONTROL,
  PARTIAL_TTL,
  STAND_IN_CACHE_CONTROL,
  todayBuildCacheControl,
} from './cacheHeader';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const PROFILES = Object.keys(CACHE_LIFE) as ReadonlyArray<CacheLifeProfile>;

const profile = fc.constantFrom(...PROFILES);
const scope = fc.constantFrom('public', 'private', 'cdn' as const);

/** A header's directives: `name` or `name=value`, in order */
const directives = (header: string) =>
  header.split(', ').map((part) => {
    const [name = '', value] = part.split('=');
    return { name, value: value === undefined ? undefined : Number(value) };
  });

const directiveValue = (header: string, name: string) =>
  directives(header).find((directive) => directive.name === name)?.value;

/** Any moment between 2000 and 2100 (epoch ms) */
const moment = fc.integer({
  max: Date.UTC(2100, 0, 1),
  min: Date.UTC(2000, 0, 1),
});

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

describe('cacheControlHeader', () => {
  it('builds every profile × scope × stale-if-error per the header rules', () => {
    fc.assert(
      fc.property(
        profile,
        scope,
        fc.boolean(),
        (name, chosenScope, staleIfError) => {
          const life = CACHE_LIFE[name];
          const header = cacheControlHeader(name, {
            scope: chosenScope,
            staleIfError,
          });

          if (chosenScope === 'private') {
            expect(header).toBe(`private, max-age=${life.maxAge}`);
            expect(isPrivateCacheControl(header)).toBe(true);
            expect(isSharedCacheControl(header)).toBe(false);
            return;
          }

          const parts = directives(header);
          expect(parts[0]).toEqual({ name: 'public', value: undefined });
          expect(directiveValue(header, 's-maxage')).toBe(life.sMaxAge);
          expect(directiveValue(header, 'max-age')).toBe(
            chosenScope === 'public' ? life.maxAge : undefined,
          );
          expect(directiveValue(header, 'stale-while-revalidate')).toBe(
            life.staleWhileRevalidate > 0
              ? life.staleWhileRevalidate
              : undefined,
          );
          expect(directiveValue(header, 'stale-if-error')).toBe(
            staleIfError && life.staleWhileRevalidate > 0
              ? life.staleWhileRevalidate
              : undefined,
          );
          expect(parts.some((part) => part.name === 'immutable')).toBe(
            name === 'immutable',
          );
          expect(header).not.toContain('private');
          expect(isSharedCacheControl(header)).toBe(true);
          expect(isPrivateCacheControl(header)).toBe(false);
        },
      ),
    );
  });

  it("the API's cacheHeader is the builder with stale-if-error", () => {
    fc.assert(
      fc.property(
        profile,
        fc.constantFrom('public', 'private' as const),
        (name, chosenScope) => {
          expect(cacheHeader(name, { scope: chosenScope })).toBe(
            cacheControlHeader(name, {
              scope: chosenScope,
              staleIfError: true,
            }),
          );
        },
      ),
    );
  });
});

describe('isSharedCacheControl / isPrivateCacheControl', () => {
  /** Any header a route or the error middleware may hold, in any case */
  const header = fc
    .shuffledSubarray([
      'public',
      'private',
      'no-store',
      'max-age=60',
      's-maxage=60',
      'stale-while-revalidate=60',
      'immutable',
    ])
    .chain((parts) =>
      fc
        .boolean()
        .map((upper) =>
          upper ? parts.join(', ').toUpperCase() : parts.join(', '),
        ),
    );

  it('a CDN may store it when it says public or s-maxage; private only otherwise', () => {
    fc.assert(
      fc.property(header, (value) => {
        const has = (name: string) =>
          value.toLowerCase().split(', ').includes(name) ||
          value.toLowerCase().includes(`${name}=`);
        const shared = has('public') || has('s-maxage');
        expect(isSharedCacheControl(value)).toBe(shared);
        expect(isPrivateCacheControl(value)).toBe(
          !shared && (has('private') || has('no-store')),
        );
      }),
    );
    expect(isSharedCacheControl(null)).toBe(false);
    expect(isPrivateCacheControl(undefined)).toBe(false);
  });
});

describe('coupled lifetimes', () => {
  it('a stand-in and a failed read are replaced in one window', () => {
    expect(CACHE_LIFE.standIn.sMaxAge).toBe(CACHE_LIFE.unavailable.sMaxAge);
  });

  it('a shared stats card is never staler than the stats page', () => {
    expect(CACHE_LIFE.statsCard.sMaxAge).toBe(CACHE_LIFE.stats.sMaxAge);
  });

  it('the Cache table keeps a partial answer as long as the CDN', () => {
    expect(PARTIAL_TTL).toBe(CACHE_LIFE.partial.sMaxAge);
    expect(directiveValue(PARTIAL_CACHE_CONTROL, 's-maxage')).toBe(PARTIAL_TTL);
    expect(PARTIAL_CACHE_CONTROL).not.toContain('stale-');
  });
});

describe('dayBuildCacheControl', () => {
  it('another day standing in is kept by no browser and the CDN 30 s at most', () => {
    fc.assert(
      fc.property(moment, moment, fc.boolean(), (asked, answered, partial) => {
        fc.pre(isoDay(asked) !== isoDay(answered));
        const header = dayBuildCacheControl(
          isoDay(asked),
          { date: isoDay(answered) },
          partial,
        );
        expect(header).toBe(STAND_IN_CACHE_CONTROL);
        expect(directiveValue(header, 'max-age')).toBe(0);
        expect(directiveValue(header, 's-maxage')).toBeLessThanOrEqual(30);
        expect(header).not.toContain('stale-');
      }),
    );
  });

  it("the asked day's own build is medium, partial only an hour", () => {
    fc.assert(
      fc.property(moment, fc.boolean(), (asked, partial) => {
        const header = dayBuildCacheControl(
          isoDay(asked),
          { date: isoDay(asked) },
          partial,
        );
        expect(header).toBe(
          partial ? PARTIAL_CACHE_CONTROL : cacheHeader('medium'),
        );
      }),
    );
  });
});

describe('todayBuildCacheControl', () => {
  it("today's build is never fresh past the next UTC midnight", () => {
    fc.assert(
      fc.property(moment, fc.boolean(), (now, partial) => {
        const header = todayBuildCacheControl(
          { date: isoDay(now) },
          partial,
          now,
        );
        const day = new Date(now);
        const nextMidnight = Date.UTC(
          day.getUTCFullYear(),
          day.getUTCMonth(),
          day.getUTCDate() + 1,
        );
        const left = Math.max(1, Math.ceil((nextMidnight - now) / 1000));
        const life = CACHE_LIFE[partial ? 'partial' : 'short'];

        expect(directiveValue(header, 'max-age')).toBe(
          Math.min(life.maxAge, left),
        );
        expect(directiveValue(header, 's-maxage')).toBe(
          Math.min(life.sMaxAge, left),
        );
        expect(directiveValue(header, 's-maxage')).toBeGreaterThanOrEqual(1);
        // Known caveat: stale-while-revalidate/stale-if-error stay uncapped
        expect(directiveValue(header, 'stale-while-revalidate')).toBe(
          life.staleWhileRevalidate > 0 ? life.staleWhileRevalidate : undefined,
        );
      }),
    );
  });

  it('any other day standing in gets the stand-in header', () => {
    fc.assert(
      fc.property(
        moment,
        fc.integer({ max: 400, min: -400 }).filter((days) => days !== 0),
        fc.boolean(),
        (now, offset, partial) => {
          const other = isoDay(now + offset * 86_400_000);
          expect(todayBuildCacheControl({ date: other }, partial, now)).toBe(
            STAND_IN_CACHE_CONTROL,
          );
        },
      ),
    );
  });
});
