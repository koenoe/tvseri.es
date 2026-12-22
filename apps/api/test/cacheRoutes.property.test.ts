import fc from 'fast-check';
import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logWarn', () => ({ logWarn: () => undefined }));

import * as v from 'valibot';
import { fetchTrending } from '@/lib/mdblist';
import { resetBreakers } from '@/lib/upstream/breaker';
import { errorCacheControl } from '@/middleware/cacheControl';
import { cacheHeader, PRIVATE_NO_STORE } from '@/utils/cacheHeader';
import { NumericIdSchema, YearParamSchema } from '@/utils/params';

import { db } from './db';
import {
  onGet,
  onTmdb,
  requestedUrls,
  resetHttp,
  resetRequests,
} from './fakeHttp';
import { request } from './request';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

describe('cache keys from request input', () => {
  /** A path segment: digits of any length, a year, or anything */
  const segment = fc.oneof(
    fc.integer({ max: 9999, min: 0 }).map((n) => String(n).padStart(4, '0')),
    fc.integer({ max: 2110, min: 1990 }).map(String),
    fc.constantFrom('1999', '2000', '2100', '2101'),
    fc.stringMatching(/^[0-9]{1,6}$/),
    fc.string({ maxLength: 6 }).map(encodeURIComponent),
  );

  it('/popular/:year asks TMDB only for a stats year, 2000 to 2100', async () => {
    await fc.assert(
      fc.asyncProperty(segment, async (year) => {
        resetHttp();
        onTmdb('/discover/tv', { page: 1, results: [], total_pages: 1 });
        const response = await request(`/popular/${year}`);
        const asked = requestedUrls().filter(
          (url) => url.host === 'api.themoviedb.org',
        );
        const valid =
          /^\d{4}$/.test(year) && Number(year) >= 2000 && Number(year) <= 2100;
        expect(asked.length > 0).toBe(valid);
        expect(response.status === 200).toBe(valid);
        for (const url of asked) {
          expect(url.searchParams.get('first_air_date.gte')).toBe(
            `${year}-01-01`,
          );
        }
      }),
    );
  });

  it('a numeric id has one spelling, so one id is one key', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string({ maxLength: 12 }),
          fc.stringMatching(/^0*[0-9]{1,11}$/),
        ),
        (text) => {
          const parsed = v.safeParse(NumericIdSchema, text);
          if (parsed.success) {
            expect(String(parsed.output)).toBe(text);
            expect(parsed.output).toBeGreaterThan(0);
          }
        },
      ),
    );
  });

  it('a year has one spelling within 2000 to 2100', () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 6 }),
        fc.oneof(
          fc.integer({ max: 9999, min: 0 }),
          fc.constantFrom(1999, 2000, 2100, 2101),
        ),
        (text, year) => {
          for (const candidate of [
            text,
            String(year),
            String(year).padStart(4, '0'),
          ]) {
            const parsed = v.safeParse(YearParamSchema, candidate);
            if (parsed.success) {
              expect(String(parsed.output)).toBe(candidate);
              expect(parsed.output).toBeGreaterThanOrEqual(2000);
              expect(parsed.output).toBeLessThanOrEqual(2100);
            }
          }
        },
      ),
    );
  });
});

describe('error responses', () => {
  /** What the route set before the outcome was known */
  const header = fc.constantFrom(
    undefined,
    cacheHeader('medium'),
    cacheHeader('short'),
    cacheHeader('immutable'),
    cacheHeader('metrics', { scope: 'private' }),
    'private, max-age=86400',
    PRIVATE_NO_STORE,
    'no-store',
    'max-age=60',
    // Shared by s-maxage alone, without `public`
    's-maxage=60',
  );
  const status = fc.oneof(
    fc.constantFrom(
      200,
      204,
      301,
      304,
      400,
      401,
      403,
      404,
      409,
      429,
      500,
      502,
      503,
    ),
    fc.integer({ max: 599, min: 200 }),
  );

  it('never carry a cache lifetime, except a cached 404', async () => {
    const app = new Hono();
    app.use(errorCacheControl());
    app.get('/:status', (c) => {
      const set = c.req.query('header');
      if (set !== undefined) {
        c.header('Cache-Control', set);
      }
      const code = Number(c.req.param('status'));
      // Statuses that carry no body
      return [204, 205, 304].includes(code)
        ? c.body(null, code as 204)
        : c.text('body', code as 200);
    });

    await fc.assert(
      fc.asyncProperty(status, header, async (code, set) => {
        const query =
          set === undefined ? '' : `?header=${encodeURIComponent(set)}`;
        const response = await app.request(`/${code}${query}`);
        const result = response.headers.get('cache-control');
        if (code < 400 || code === 404) {
          expect(result).toBe(set ?? null);
          return;
        }
        if (set === undefined) {
          expect(result).toBeNull();
          return;
        }
        expect(result).toMatch(/no-store/);
        expect(result).not.toMatch(/max-age|s-maxage|stale-|public|immutable/);
        expect(result).toBe(
          /public|s-maxage/.test(set)
            ? 'no-store'
            : /no-store/.test(set)
              ? set
              : PRIVATE_NO_STORE,
        );
      }),
      { numRuns: 200 },
    );
  });
});

describe('our MDBList lists', () => {
  const TRENDING = 'https://api.mdblist.com/lists/koenoe/trending/items';

  /**
   * What MDBList answers on one refresh, half a day after the last; or a read
   * an hour on, which the stored copy answers without asking
   */
  const answer = fc.oneof(
    fc.constant({ kind: 'soon' as const }),
    fc.record({
      ids: fc.uniqueArray(fc.integer({ max: 99, min: 1 }), {
        maxLength: 5,
        minLength: 1,
      }),
      kind: fc.constant('list' as const),
    }),
    fc.record({ kind: fc.constantFrom('empty', '404', '503' as const) }),
  );

  beforeEach(() => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 2, 8), toFake: ['Date'] });
  });

  it('a refresh never stores an empty or missing list over a good one', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(answer, { maxLength: 6, minLength: 1 }),
        async (answers) => {
          db.reset();
          resetHttp();
          // Each run starts at the same moment: the breaker must not remember
          // the last run's 503s (its window would count them as recent)
          resetBreakers();
          vi.setSystemTime(Date.UTC(2026, 11, 2, 8));
          let stored: ReadonlyArray<number> | undefined;
          // Whether the last refresh stored (a 503 serves the copy, unrenewed)
          let renewed = false;
          for (const next of answers) {
            if (next.kind === 'soon') {
              vi.setSystemTime(Date.now() + 3_600_000);
              if (stored !== undefined && renewed) {
                resetRequests();
                const read = await fetchTrending();
                // A copy under half a day old costs no MDBList call
                expect(requestedUrls()).toEqual([]);
                expect(read).toEqual(stored);
              }
              continue;
            }
            // Half a day on: the stored copy is due a refresh
            vi.setSystemTime(Date.now() + 13 * 3_600_000);
            if (next.kind === 'list') {
              onGet(TRENDING, {
                movies: [],
                shows: next.ids.map((id) => ({ id })),
              });
            } else if (next.kind === 'empty') {
              onGet(TRENDING, { movies: [], shows: [] });
            } else {
              onGet(TRENDING, {}, { status: Number(next.kind) });
            }
            const read = await fetchTrending().then(
              (ids) => ({ ids }),
              () => ({ failed: true }),
            );

            renewed = next.kind !== '503';
            const fresh = next.kind === 'list' ? next.ids : undefined;
            if (fresh) {
              stored = fresh;
            } else if (next.kind !== '503') {
              // A 404 or a show-less list: the copy stays, or nothing yet
              stored = stored ?? [];
            }
            if (next.kind === '503' && stored === undefined) {
              expect(read).toEqual({ failed: true });
            } else {
              expect(read).toEqual({ ids: stored });
            }
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('CDN lives against the data behind them', () => {
  it('Trending: an edit to its list is at the CDN within a day, the stored copy’s 12 h included', async () => {
    onGet('https://api.mdblist.com/lists/koenoe/trending/items', {
      movies: [],
      shows: [],
    });
    const response = await request('/collection/trending');
    const sMaxAge = Number(
      /s-maxage=(\d+)/.exec(response.headers.get('cache-control') ?? '')?.[1],
    );
    // The web's two nested reads and Home's own page each add as much again
    expect(12 * 3600 + 4 * sMaxAge).toBeLessThanOrEqual(86_400);
  });

  it('the owner-edited top-rated list is kept at most a day at the CDN', async () => {
    onGet('https://api.mdblist.com/lists/koenoe/imdb-top-rated-by-koen/items', {
      movies: [],
      shows: [{ id: 1 }],
    });
    const response = await request('/collection/top-rated');
    const sMaxAge = Number(
      /s-maxage=(\d+)/.exec(response.headers.get('cache-control') ?? '')?.[1],
    );
    // MDBList lists are re-read every 12 h; an edit shows within a day
    expect(sMaxAge).toBeLessThanOrEqual(86_400);
  });
});
