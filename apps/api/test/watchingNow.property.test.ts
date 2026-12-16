import {
  CirclePeopleSchema,
  LibraryPageSchema,
  OverviewSchema,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import { personId, seedFollow } from './follows';
import { listItem, seedWatched, tmdbEpisode } from './library';
import { markEpisode } from './markEpisode';
import { measureReads } from './readUnits';
import { request } from './request';
import { seedUser } from './seed';
import { resetTestState } from './state';
import { withStream } from './stream';

/**
 * The owner's rule: what someone is watching (the follow lists' "watching
 * now", Circle) is always Up next's first series, and a series is on
 * Watching exactly when it has an Up next. Checked through every route that
 * says it, for generated libraries: waits on this or a later season, dated
 * or undated, run out or not; seasons all out or still airing; gaps;
 * stopped and snoozed series.
 */

fc.configureGlobal({ numRuns: 60, seed: 20261215 });

const NOW = Date.parse('2026-11-12T12:00:00Z');
const DAY = 86_400_000;
const HOUR = 3_600_000;
const PERSON = personId('watcher');
const VIEWER = personId('viewer');

type Season = Readonly<{ episodes: number; aired: number }>;

/**
 * Up to three seasons out in full, the last maybe still airing weekly, and
 * maybe one more announced and not started
 */
const seasonsArb = fc
  .record({
    announced: fc.boolean(),
    full: fc.array(fc.integer({ max: 3, min: 1 }), {
      maxLength: 3,
      minLength: 1,
    }),
    lastAired: fc.option(fc.integer({ max: 3, min: 1 }), { nil: null }),
  })
  .map(({ announced, full, lastAired }) => {
    const seasons: Season[] = full.map((episodes, index) =>
      index === full.length - 1 && lastAired !== null
        ? { aired: Math.min(lastAired, episodes), episodes: episodes + 1 }
        : { aired: episodes, episodes },
    );
    return announced ? [...seasons, { aired: 0, episodes: 3 }] : seasons;
  });

const prefArb = (seasonCount: number) =>
  fc.oneof(
    fc.constant(null),
    fc.record({
      paused: fc.constant('snooze'),
      pausedAt: fc.constant(NOW - 5 * DAY),
      // ran out, runs out later today, or still holds tomorrow
      snoozedUntil: fc.constantFrom(NOW - DAY, NOW + 3 * HOUR, NOW + DAY),
    }),
    fc.record({ paused: fc.constant('stop'), pausedAt: fc.constant(1) }),
    fc.record(
      {
        // chosen before or after the last watch
        waitAt: fc.constantFrom(NOW - 40 * DAY, NOW - DAY),
        waitSeason: fc.integer({ max: seasonCount, min: 1 }),
        // a binge day gone by, to come, or none yet
        waitUntil: fc.constantFrom('2026-10-01', '2026-12-31'),
      },
      { requiredKeys: ['waitAt', 'waitSeason'] },
    ),
  );

const seriesArb = seasonsArb.chain((seasons) =>
  fc.record({
    // days before NOW of the latest watch
    lastWatchDaysAgo: fc.integer({ max: 60, min: 2 }),
    // each aired episode watched or not: gaps, later seasons first
    marks: fc.array(fc.boolean(), {
      maxLength: seasons.reduce((sum, season) => sum + season.aired, 0),
      minLength: seasons.reduce((sum, season) => sum + season.aired, 0),
    }),
    pref: prefArb(seasons.length),
    seasons: fc.constant(seasons),
  }),
);

const libraryArb = fc.uniqueArray(seriesArb, {
  maxLength: 4,
  minLength: 1,
  selector: (series) => series.lastWatchDaysAgo,
});

type Series = typeof seriesArb extends fc.Arbitrary<infer T> ? T : never;

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const seedSeries = (series: Series, id: number) => {
  const { seasons } = series;
  const airing = seasons.findIndex((season) => season.aired < season.episodes);
  const airingSeason = seasons[airing];
  const nextToAir = airingSeason
    ? {
        ...tmdbEpisode(
          airing + 1,
          airingSeason.aired + 1,
          isoDay(NOW + 3 * DAY),
        ),
        // the season's last: all out once it airs, a wait on it ends
        ...(airingSeason.aired + 1 === airingSeason.episodes && {
          episode_type: 'finale',
        }),
      }
    : null;
  fakeShow({
    ...(nextToAir && { extra: { next_episode_to_air: nextToAir } }),
    id,
    seasons: seasons.map((season, index) => ({
      // a season still to start airs after NOW; the rest weekly up to a week ago
      airDate:
        season.aired === 0
          ? isoDay(NOW + 3 * DAY)
          : isoDay(
              NOW -
                (season.aired * 7 + 7 + (seasons.length - index) * 60) * DAY,
            ),
      aired: season.aired,
      episodes: season.episodes,
    })),
    status: airing === -1 ? 'Ended' : 'Returning Series',
  });

  const aired = seasons.flatMap((season, index) =>
    Array.from({ length: season.aired }, (_, e) => [index + 1, e + 1] as const),
  );
  const watched = aired.filter((_, index) => series.marks[index]);
  if (watched.length === 0) {
    return;
  }
  const lastAt = NOW - series.lastWatchDaysAgo * DAY;
  const firstAt = lastAt - (watched.length - 1) * 1000;
  seedWatched(PERSON, id, watched, new Date(firstAt).toISOString());
  // listSync's placement: started with an aired episode open is In progress
  const open = watched.length < aired.length;
  db.seed('Lists', [
    listItem(PERSON, open ? 'IN_PROGRESS' : 'WATCHED', id, lastAt),
    ...(series.pref
      ? [
          {
            ...series.pref,
            pk: `USER#${PERSON}`,
            seriesId: id,
            sk: `PREF#SERIES#${id}`,
          },
        ]
      : []),
  ]);
};

const seed = (library: ReadonlyArray<Series>) => {
  resetTestState();
  // each run starts at NOW (a run before may have moved the clock on)
  vi.setSystemTime(NOW);
  seedUser({ id: PERSON, username: 'watcher' });
  seedUser({ followingCount: 1, id: VIEWER, username: 'viewer' });
  seedFollow(VIEWER, PERSON, 1000);
  library.forEach((series, index) => {
    seedSeries(series, index + 1);
  });
};

const read = async <S extends v.GenericSchema>(
  path: string,
  schema: S,
): Promise<v.InferOutput<S>> => {
  const response = await request(path, { as: VIEWER });
  expect(response.status).toBe(200);
  return v.parse(schema, await response.json());
};

const FollowPageSchema = v.object({
  items: v.array(
    v.object({
      id: v.string(),
      watching: v.nullable(v.object({ seriesId: v.number() })),
    }),
  ),
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('what someone is watching is Up next’s first series, everywhere', () => {
  it('the follow list, Circle and Up next agree, and Watching always has an Up next', async () => {
    await fc.assert(
      fc.asyncProperty(libraryArb, async (library) => {
        seed(library);

        const [overview, following, circle, watching] = await Promise.all([
          read(`/user/${PERSON}/overview`, OverviewSchema),
          read(
            `/user/${VIEWER}/following?include=watching&limit=24`,
            FollowPageSchema,
          ),
          read('/me/circle/people', CirclePeopleSchema),
          read(`/user/${PERSON}/library/watching`, LibraryPageSchema),
        ]);

        const upNextHead = overview.upNext[0]?.seriesId ?? null;
        const fromFollowList =
          following.items.find((item) => item.id === PERSON)?.watching
            ?.seriesId ?? null;
        const fromCircle =
          circle.following.find((row) => row.id === PERSON)?.watching
            ?.seriesId ?? null;

        expect(fromFollowList).toBe(upNextHead);
        expect(fromCircle).toBe(upNextHead);

        // Watching ⇔ an Up next: every series on the shelf has its next episode
        for (const item of watching.items) {
          expect(item.progress?.next ?? null).not.toBeNull();
        }
        // and the series watched now is on Watching
        if (upNextHead !== null) {
          expect(watching.items.map((item) => item.id)).toContain(upNextHead);
        }
      }),
    );
  });
});

/** What the follow list says the person watches, and their own Up next's head */
const bothSay = async () => {
  const [overview, following] = await Promise.all([
    read(`/user/${PERSON}/overview`, OverviewSchema),
    read(
      `/user/${VIEWER}/following?include=watching&limit=24`,
      FollowPageSchema,
    ),
  ]);
  return {
    stored:
      following.items.find((item) => item.id === PERSON)?.watching?.seriesId ??
      null,
    upNext: overview.upNext[0]?.seriesId ?? null,
  };
};

const followListReads = async () =>
  (
    await measureReads(() =>
      request(`/user/${VIEWER}/following?include=watching&limit=24`, {
        as: VIEWER,
      }),
    )
  ).report.commands;

/** A write of the person's that can change Up next's head, on series `id` */
const actionArb = fc.record({
  id: fc.integer({ max: 4, min: 1 }),
  kind: fc.constantFrom(
    'stop',
    'snooze',
    'back',
    'wait',
    'remove',
    'mark',
  ) as fc.Arbitrary<'stop' | 'snooze' | 'back' | 'wait' | 'remove' | 'mark'>,
});

type Action = typeof actionArb extends fc.Arbitrary<infer T> ? T : never;

const perform = async (action: Action, library: ReadonlyArray<Series>) => {
  const series = library[action.id - 1];
  if (!series) {
    return;
  }
  const prefs = (body: Record<string, unknown>) =>
    request(`/me/series/${action.id}/prefs`, {
      as: PERSON,
      body,
      method: 'PATCH',
    });
  switch (action.kind) {
    case 'stop':
      return prefs({ paused: 'stop' });
    case 'snooze':
      return prefs({ paused: 'snooze' });
    case 'back':
      return prefs({ paused: null });
    case 'wait':
      return prefs({ waitSeason: series.seasons.length });
    case 'remove':
      return request(`/user/${PERSON}/list/in_progress/${action.id}`, {
        as: PERSON,
        method: 'DELETE',
      });
    case 'mark':
      // the first aired episode, through the watched stream
      return withStream(() =>
        markEpisode({ episode: 1, season: 1, show: action.id, userId: PERSON }),
      );
  }
};

describe('what someone is watching, stored, is the rule worked out live', () => {
  it('is served stored, and equals Up next’s head until it says it holds and after', async () => {
    await fc.assert(
      fc.asyncProperty(
        libraryArb,
        // later the same day (a snooze ends), or up to four days on
        // (episodes air, waits end, days turn)
        fc.oneof(
          fc.integer({ max: 12 * 60 - 1, min: 0 }),
          fc.integer({ max: 4 * 24 * 60, min: 0 }),
        ),
        async (library, minutesOn) => {
          seed(library);
          const first = await bothSay();
          expect(first.stored).toBe(first.upNext);
          // the first view stored it: the next one reads no In progress
          expect((await followListReads()).QueryCommand).toBe(1);

          vi.setSystemTime(NOW + minutesOn * 60_000);
          const later = await bothSay();
          expect(later.stored).toBe(later.upNext);
        },
      ),
    );
  });

  it('is never served out of date after a write that changes it', async () => {
    await fc.assert(
      fc.asyncProperty(libraryArb, actionArb, async (library, action) => {
        seed(library);
        await bothSay();
        await perform(action, library);
        const after = await bothSay();
        expect(after.stored).toBe(after.upNext);
      }),
    );
  });

  it('is worked out by the watched stream, so a view after a mark reads it stored', async () => {
    await fc.assert(
      fc.asyncProperty(libraryArb, async (library) => {
        seed(library);
        await withStream(() =>
          markEpisode({ episode: 1, season: 1, show: 1, userId: PERSON }),
        );
        expect((await followListReads()).QueryCommand).toBe(1);
        const after = await bothSay();
        expect(after.stored).toBe(after.upNext);
      }),
    );
  });
});
