import { episodeCode } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

fc.configureGlobal({ numRuns: 25, seed: 20261130 });

// TMDB shows are cached per container: one id per generated show
let nextShow = 77_000;

const pad = (value: number) => String(value).padStart(3, '0');

/**
 * `pastDate`: a season with nothing aired still dated in the past (TMDB's
 * date ahead of its episodes), which a whole-show mark must refuse whole
 */
type Season = Readonly<{ episodes: number; aired: number; pastDate: boolean }>;

/** An earlier watch of the show, as a sync stored it */
const storedWatch = (seriesId: number, season: number, episode: number) => ({
  episodeNumber: episode,
  gsi1pk: `USER#${USER_ID}#SERIES#${seriesId}`,
  gsi1sk: `S${pad(season)}#E${pad(episode)}`,
  gsi2pk: `USER#${USER_ID}#WATCHED`,
  gsi2sk: Date.UTC(2024, 0, 1) + episode,
  importId: '01234567-89ab-4cde-8f01-234567890abc',
  pk: `USER#${USER_ID}`,
  seasonNumber: season,
  seriesId,
  sk: `SERIES#${seriesId}#S${pad(season)}#E${pad(episode)}`,
  source: 'csv',
  userId: USER_ID,
  watchedAt: Date.UTC(2024, 0, 1) + episode,
});

const watchedCodes = () =>
  new Map(db.dump('Watched').map((item) => [episodeCode(item as never), item]));

/** A show of one to three seasons with specials, part aired, and the viewer's marks */
const scenario = fc
  .array(
    fc
      .record({ aired: fc.nat(5), extra: fc.nat(2), pastDate: fc.boolean() })
      .map(
        ({ aired, extra, pastDate }): Season => ({
          aired,
          episodes: aired + extra,
          pastDate,
        }),
      ),
    { maxLength: 3, minLength: 1 },
  )
  .chain((seasons) => {
    const all = [
      [0, 2] as const,
      ...seasons.map((s, i) => [i + 1, s.episodes] as const),
    ].flatMap(([season, count]) =>
      Array.from({ length: count }, (_, e) => [season, e + 1] as const),
    );
    return fc.record({
      scope: fc.option(fc.integer({ max: seasons.length, min: 1 }), {
        nil: undefined,
      }),
      seasons: fc.constant(seasons),
      skipped: fc.subarray(all),
      watched: fc.subarray(all),
    });
  });

describe('scope marks and unmarks (marking-11, -12, -16, -25)', () => {
  it('write only the open aired episodes as here, keep every earlier watch, and unmark the scope', async () => {
    await fc.assert(
      fc.asyncProperty(
        scenario,
        async ({ scope, seasons, skipped, watched }) => {
          db.reset();
          seedUser();
          nextShow += 1;
          const show = nextShow;
          fakeShow({
            id: show,
            seasons: seasons.map((season) => ({
              airDate:
                season.aired > 0 || season.pastDate
                  ? '2020-01-01'
                  : '2099-01-01',
              aired: season.aired,
              episodes: season.episodes,
            })),
            specials: { airDate: '2020-01-01', episodes: 2 },
          });
          db.seed(
            'Watched',
            watched.map(([season, episode]) =>
              storedWatch(show, season, episode),
            ),
          );
          const watchedSet = new Set(
            watched.map(([s, e]) =>
              episodeCode({ episodeNumber: e, seasonNumber: s }),
            ),
          );
          const skip = skipped
            .map(([s, e]) => episodeCode({ episodeNumber: e, seasonNumber: s }))
            .filter((code) => !watchedSet.has(code));
          if (skip.length > 0) {
            await request(`/me/series/${show}/prefs`, {
              as: USER_ID,
              body: { skip },
              method: 'PATCH',
            });
          }
          const before = watchedCodes();
          const path = `/user/${USER_ID}/watched/series/${show}${scope === undefined ? '' : `/season/${scope}`}`;
          const inScope = (season: number) =>
            scope === undefined ? season > 0 : season === scope;
          const isAired = (season: number, episode: number) =>
            season === 0 || episode <= (seasons[season - 1]?.aired ?? 0);

          const marked = await request(path, {
            as: USER_ID,
            body: { watchProvider: null },
            method: 'POST',
          });
          const scopeSeasons = seasons.filter((_, index) => inScope(index + 1));
          // whole or not at all: one season dated as aired with nothing aired
          // refuses the whole-show mark before any write (a season without
          // episodes isn't listed: TMDB's empty seasons are left out)
          const pastDatedUnaired = seasons.some(
            (season) =>
              season.aired === 0 && season.pastDate && season.episodes > 0,
          );
          const refusable =
            seasons[0]!.aired === 0 ||
            (scope === undefined
              ? pastDatedUnaired
              : scopeSeasons[0]!.aired === 0);
          if (marked.status !== 201) {
            expect(refusable).toBe(true);
            expect(watchedCodes()).toEqual(before);
            return;
          }
          expect(scope === undefined && pastDatedUnaired).toBe(false);
          const after = watchedCodes();
          const kept = new Set(
            (await skippedNow(show)).filter((code) => !before.has(code)),
          );
          for (const [code, item] of after) {
            const old = before.get(code);
            if (old) {
              // an episode watched before is never rewritten
              expect(item).toEqual(old);
              continue;
            }
            const { episodeNumber, seasonNumber } = item as {
              episodeNumber: number;
              seasonNumber: number;
            };
            expect(inScope(seasonNumber)).toBe(true);
            expect(isAired(seasonNumber, episodeNumber)).toBe(true);
            expect(skip).not.toContain(code);
            expect(item.source).toBe('here');
          }
          // skipped stays skipped
          expect(kept).toEqual(new Set(skip));
          // the answer is the scope's watched set
          const answer = (await marked.json()) as ReadonlyArray<{
            seasonNumber: number;
            episodeNumber: number;
          }>;
          const scopeWatched = [...after.entries()]
            .filter(([, item]) => {
              const { seasonNumber } = item as { seasonNumber: number };
              // a season's watched ones, the ones TMDB hasn't aired too
              return scope === undefined
                ? seasonNumber > 0 &&
                    (seasons[seasonNumber - 1]?.aired ?? 0) > 0
                : seasonNumber === scope;
            })
            .map(([code]) => code)
            .sort();
          expect(answer.map((item) => episodeCode(item)).sort()).toEqual(
            scopeWatched,
          );

          const unmarked = await request(path, {
            as: USER_ID,
            method: 'DELETE',
          });
          expect(unmarked.status).toBe(200);
          for (const [code, item] of after) {
            const { seasonNumber } = item as { seasonNumber: number };
            // a whole-show unmark keeps specials
            expect(watchedCodes().has(code)).toBe(!inScope(seasonNumber));
          }
        },
      ),
    );
  });
});

const skippedNow = async (show: number) => {
  const response = await request(`/me/series/${show}/prefs`, { as: USER_ID });
  return ((await response.json()) as { skipped: ReadonlyArray<string> })
    .skipped;
};

describe('a season past a thousand watched episodes (marking-12)', () => {
  it('a scope mark keeps every earlier watch and a scope unmark removes them all', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ max: 1004, min: 998 }), async (count) => {
        db.reset();
        seedUser();
        nextShow += 1;
        const show = nextShow;
        fakeShow({
          id: show,
          seasons: [{ airDate: '2000-01-01', episodes: count + 1 }],
        });
        db.seed(
          'Watched',
          Array.from({ length: count }, (_, index) =>
            storedWatch(show, 1, index + 1),
          ),
        );
        const before = watchedCodes();
        const path = `/user/${USER_ID}/watched/series/${show}/season/1`;

        const marked = await request(path, {
          as: USER_ID,
          body: { watchProvider: null },
          method: 'POST',
        });
        expect(marked.status).toBe(201);
        const after = watchedCodes();
        expect(after.size).toBe(count + 1);
        const rewritten = [...before].filter(
          ([code, item]) => after.get(code)?.watchedAt !== item.watchedAt,
        );
        expect(rewritten).toEqual([]);

        await request(path, { as: USER_ID, method: 'DELETE' });
        expect(watchedCodes().size).toBe(0);
      }),
      { numRuns: 3 },
    );
  });
});

describe('a whole-show mark past the cap (marking-13)', () => {
  it('is refused before anything is read or written', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 1010, min: 995 }),
        fc.integer({ max: 3, min: 0 }),
        async (aired, watchedBefore) => {
          db.reset();
          seedUser();
          nextShow += 1;
          const show = nextShow;
          fakeShow({
            id: show,
            seasons: [{ airDate: '2000-01-01', episodes: aired }],
          });
          db.seed(
            'Watched',
            Array.from({ length: watchedBefore }, (_, index) =>
              storedWatch(show, 1, index + 1),
            ),
          );
          const before = watchedCodes();
          const response = await request(
            `/user/${USER_ID}/watched/series/${show}`,
            { as: USER_ID, body: { watchProvider: null }, method: 'POST' },
          );
          expect(response.status).toBe(aired > 1000 ? 413 : 201);
          if (aired > 1000) {
            expect(watchedCodes()).toEqual(before);
          }
        },
      ),
      { numRuns: 4 },
    );
  });
});
