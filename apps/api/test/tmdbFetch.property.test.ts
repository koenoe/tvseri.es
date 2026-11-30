import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { tmdbFetch } from '@/lib/tmdb/client';
import { UpstreamUnavailableError } from '@/lib/upstream/errors';
import { withTmdbCap } from '@/lib/upstream/requestCap';
import { dedupe, resetDedupe } from '@/utils/dedupe';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

/** One TMDB read: a show, maybe a query (its keys in one order), maybe appends */
type ShowRead = Readonly<{
  kind: 'show';
  id: number;
  language: 'en' | 'fr' | undefined;
  page: 1 | 2 | undefined;
  append: ReadonlyArray<'credits' | 'videos'> | undefined;
}>;

/** A read with its query string built already (`search`), as Discover asks */
type SearchRead = Readonly<{ kind: 'search'; genre: 18 | 35 | 80 }>;

type Read = ShowRead | SearchRead;

const read: fc.Arbitrary<Read> = fc.oneof(
  {
    arbitrary: fc.record({
      append: fc.option(fc.subarray(['credits', 'videos'] as const), {
        nil: undefined,
      }),
      id: fc.integer({ max: 3, min: 1 }),
      kind: fc.constant('show' as const),
      language: fc.constantFrom('en', 'fr', undefined),
      page: fc.constantFrom(1, 2, undefined),
    }),
    weight: 3,
  },
  fc.record({
    genre: fc.constantFrom(18, 35, 80 as const),
    kind: fc.constant('search' as const),
  }),
);

/** What TMDB was asked, the API key aside, as one comparable string */
const asked = (url: URL) => {
  const params = new URLSearchParams(url.searchParams);
  params.delete('api_key');
  params.sort();
  return `${url.pathname}?${params}`;
};

/** The request a read means */
const meant = (one: Read) => {
  if (one.kind === 'search') {
    return `/3/discover/tv?with_genres=${one.genre}`;
  }
  const { append, id, language, page } = one;
  const params = new URLSearchParams();
  if (append) params.set('append_to_response', append.join(','));
  if (language) params.set('language', language);
  if (page) params.set('page', String(page));
  params.sort();
  return `/3/tv/${id}?${params}`;
};

let fetched: string[] = [];

beforeEach(() => {
  fetched = [];
  // TMDB answers with what it was asked, a tick later (so reads overlap)
  vi.stubGlobal('fetch', async (input: Request | URL | string) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    fetched.push(asked(url));
    await new Promise((resolve) => setTimeout(resolve, 0));
    return new Response(JSON.stringify({ asked: asked(url) }), {
      headers: { 'content-type': 'application/json' },
    });
  });
});

const tmdbRead = (one: Read) =>
  (one.kind === 'search'
    ? tmdbFetch('/3/discover/tv', { search: `?with_genres=${one.genre}` })
    : tmdbFetch(`/3/tv/${one.id}`, {
        append: one.append as never,
        query: { language: one.language, page: one.page },
      })) as Promise<Readonly<{ asked: string }> | undefined>;

describe('tmdbFetch', () => {
  it('every caller gets the answer to its own request; equal requests share one call', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(read, { maxLength: 12, minLength: 1 }),
        async (reads) => {
          fetched = [];
          const answers = await Promise.all(reads.map(tmdbRead));
          for (const [index, answer] of answers.entries()) {
            expect(answer?.asked).toBe(meant(reads[index] as Read));
          }
          // One call per distinct request, never one per caller
          expect([...fetched].sort()).toEqual(
            [...new Set(reads.map(meant))].sort(),
          );
        },
      ),
    );
  });

  it('inside a cap, at most that many real calls start; joins of a call in flight are free', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 5, min: 0 }),
        fc.array(read, { maxLength: 10, minLength: 1 }),
        async (cap, reads) => {
          fetched = [];
          const outcomes = await withTmdbCap(cap, () =>
            Promise.all(
              reads.map((one) =>
                tmdbRead(one).then(
                  () => 'answered',
                  (error: unknown) =>
                    error instanceof UpstreamUnavailableError
                      ? 'capped'
                      : 'error',
                ),
              ),
            ),
          );
          const distinct = new Set(reads.map(meant)).size;
          expect(fetched.length).toBe(Math.min(cap, distinct));
          expect(outcomes).not.toContain('error');
          expect(outcomes.includes('capped')).toBe(distinct > cap);
          // Outside a cap nothing is counted
          fetched = [];
          await Promise.all(reads.map(tmdbRead));
          expect(fetched.length).toBe(distinct);
        },
      ),
    );
  });
});

describe('dedupe', () => {
  it('shares one run per key while in flight, and runs again once it settled', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom('a', 'b', 'c'), {
          maxLength: 12,
          minLength: 1,
        }),
        fc.boolean(),
        async (keys, fails) => {
          const runs = new Map<string, number>();
          const run = (key: string) =>
            dedupe(key, async () => {
              runs.set(key, (runs.get(key) ?? 0) + 1);
              await Promise.resolve();
              if (fails) {
                throw new Error(key);
              }
              return `${key}:${runs.get(key)}`;
            });
          const settle = (key: string) =>
            run(key).then(
              (value) => value,
              (error: Error) => `failed ${error.message}`,
            );
          const first = await Promise.all(keys.map(settle));
          const distinct = new Set(keys);
          expect([...runs.values()]).toEqual([...distinct].map(() => 1));
          for (const [index, key] of keys.entries()) {
            expect(first[index]).toBe(fails ? `failed ${key}` : `${key}:1`);
          }
          // Settled, so asked again it runs again
          await Promise.all(keys.map(settle));
          expect([...runs.values()]).toEqual([...distinct].map(() => 2));
        },
      ),
    );
  });
});

describe('resetDedupe', () => {
  it('forgets a call left hanging, so the next one runs again', async () => {
    await fc.assert(
      fc.asyncProperty(fc.constantFrom('a', 'b', 'c'), async (key) => {
        let runs = 0;
        // A call that never settles (a test that left TMDB hanging)
        dedupe(key, () => {
          runs++;
          return new Promise<never>(() => undefined);
        });
        resetDedupe();
        // Joining the hanging call would never settle: fail fast instead
        const next = await Promise.race([
          dedupe(key, async () => {
            runs++;
            return 'fresh';
          }),
          new Promise((resolve) => setTimeout(() => resolve('joined'), 20)),
        ]);
        expect(next).toBe('fresh');
        expect(runs).toBe(2);
        resetDedupe();
      }),
      { numRuns: 10 },
    );
  });
});
