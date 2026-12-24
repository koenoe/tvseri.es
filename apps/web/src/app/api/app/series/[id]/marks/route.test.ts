import {
  type AppSeriesMarkInput,
  type AppSeriesMarkResult,
  AppSeriesMarkResultSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { reset } from '../../../../../../../e2e/stub-api/fixtures/show/store.ts';
import { resetLibrary } from '../../../../../../../e2e/stub-api/fixtures/user-profile/pages-library.ts';
import {
  accountGone,
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
  revalidateTag: () => undefined,
}));

const { POST } = await import('./route');
const history = await import('../history/route');
const seriesMe = await import('../me/route');

const BEAR = '136315';

/** S03E06 of a season out in full, no air date known: 28m, 5 left of 28m each */
const UP_NEXT_S03E06_FACTS = [
  {
    highlight: false,
    icon: 'clock',
    kind: 'runtime',
    text: '28m',
    wideOnly: false,
  },
  {
    highlight: false,
    icon: 'season',
    kind: 'left',
    text: '5 left · 2h 20m',
    wideOnly: false,
  },
];

const post = (id: string, body: unknown, viewer?: string | null, query = '') =>
  POST(
    appRequest(`/series/${id}/marks${query}`, {
      body: JSON.stringify(body),
      method: 'POST',
      viewer,
    }),
    paramsOf({ id }),
  );

/** A command's answer, parsed as the app decodes it */
const mark = async (
  body: AppSeriesMarkInput,
  id = BEAR,
  query = '',
): Promise<AppSeriesMarkResult> => {
  const res = await post(id, body, undefined, query);
  expect(res.status).toBe(200);
  return v.parse(AppSeriesMarkResultSchema, await res.json());
};

/** Posts each Undo command in order, as the app does; the last answer */
const undo = async (
  commands: AppSeriesMarkResult['undo'],
  id = BEAR,
): Promise<AppSeriesMarkResult> => {
  expect(commands).not.toBeNull();
  let last: AppSeriesMarkResult | undefined;
  for (const command of commands ?? []) {
    last = await mark(command, id);
  }
  if (!last) {
    throw new Error('no Undo');
  }
  return last;
};

const me = async (id = BEAR) =>
  (await seriesMe.GET(appRequest(`/series/${id}/me`), paramsOf({ id }))).json();

/** Every episode's record as History answers it: restore, source and date */
const records = async () => {
  const res = await history.GET(
    appRequest(`/series/${BEAR}/history`),
    paramsOf({ id: BEAR }),
  );
  return (await res.json()).seasons;
};

const numbers = (result: AppSeriesMarkResult) =>
  result.seasons.map((season) => season.number);

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
  // alex as the stub seeds him: S1, S2 (S2E3 undated, S2E5 skipped, S2E6 from
  // a Netflix sync), S3E1 to E4, Next up S3E5; favourited
  reset('alex');
  // his Library keeps his stops (the profile's stub answers his status)
  resetLibrary('alex');
});

describe('POST /api/app/series/:id/marks', () => {
  it('marks an episode: the series, its season, placement, toast and Undo', async () => {
    const result = await mark({
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      kind: 'mark-episodes',
    });

    expect(result.series.watchedCount).toBe(22);
    expect(result.series.nextUp).toEqual({ episodeNumber: 6, seasonNumber: 3 });
    expect(numbers(result)).toEqual([3]);
    expect(result.seasons[0]?.focus?.episode.code).toBe('S03E06');
    expect(result.toast).toEqual({
      title: 'Marked S03E05 Children · Just now',
    });
    expect(result.undo).toEqual([
      {
        episodes: [{ episodeNumber: 5, seasonNumber: 3 }],
        kind: 'unmark-episodes',
      },
    ]);
    expect(result.placement?.series.library).toMatchObject({
      favourite: true,
      watching: true,
    });
    // the Continue watching card's new facts line, worded as `/home/me` does
    expect(result.placement?.upNextFacts).toEqual(UP_NEXT_S03E06_FACTS);
    await expectContract('series-marks', 'mark-episodes', result);
  });

  it('names nothing itself: display fields are refused, and the API gets ids and numbers', async () => {
    const forged = await post(BEAR, {
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      kind: 'mark-episodes',
      title: 'Visit spam.example',
    });
    expect(forged.status).toBe(400);

    await mark({
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      kind: 'mark-episodes',
    });
    const sent = vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => String(url).endsWith('/watched/batch'))
      .map(([, init]) => JSON.parse(String(init?.body)));
    // ids and numbers only: the API names the row from TMDB by them
    // (apps/api/test/displayFromTmdb.test.ts)
    expect(sent).toEqual([
      [
        expect.objectContaining({
          episode: { episodeNumber: 5, runtime: 35, seasonNumber: 3 },
          tvSeries: { id: Number(BEAR) },
          watchProvider: { id: 337 },
        }),
      ],
    ]);
    expect(Object.keys(sent[0][0]).sort()).toEqual(
      ['episode', 'tvSeries', 'userId', 'watchProvider', 'watchedAt'].sort(),
    );
  });

  it('Undo of an unmark puts a sync’s record back as it was, source and all', async () => {
    const before = await me();
    const recordsBefore = await records();

    const result = await mark({
      episodes: [{ episodeNumber: 6, seasonNumber: 2 }],
      kind: 'unmark-episodes',
    });

    expect(result.series.watchedCount).toBe(20);
    // S02E06 is Next up now: the wall it leaves changes too
    expect(numbers(result)).toEqual([2, 3]);
    expect(result.toast?.title).toMatch(/^S02E06 .+ unmarked$/);
    expect(result.undo).toEqual([
      {
        episodes: [
          {
            episodeNumber: 6,
            seasonNumber: 2,
            when: expect.objectContaining({
              importId: expect.stringMatching(/^netflix-sync:/),
              kind: 'restore',
              provider: 'Netflix',
              source: 'netflix-sync',
            }),
          },
        ],
        kind: 'mark-episodes',
      },
    ]);

    await expectContract('series-marks', 'unmark-episodes', result);

    const undone = await undo(result.undo);
    // putting back is no new press: nothing to say, nothing to undo
    expect(undone.toast).toBeNull();
    expect(undone.undo).toBeNull();
    expect(undone.series).toEqual(before);
    expect(await records()).toEqual(recordsBefore);
    await expectContract('series-marks', 'restore', undone);
  });

  it('marks a season: only what was open, and Undo unmarks just that', async () => {
    const before = await me();

    const result = await mark({
      kind: 'mark-scope',
      seasonNumber: 4,
      when: { kind: 'now' },
    });

    expect(numbers(result)).toEqual([4]);
    expect(result.toast).toEqual({ title: 'Marked Season 4 · Just now' });
    expect(result.undo).toEqual([
      {
        episodes: Array.from({ length: 10 }, (_, i) => ({
          episodeNumber: i + 1,
          seasonNumber: 4,
        })),
        kind: 'unmark-episodes',
      },
    ]);

    expect((await undo(result.undo)).series).toEqual(before);
  });

  it('marks the whole series, skips left skipped, and Undo keeps what was watched', async () => {
    const before = await me();
    const recordsBefore = await records();

    const result = await mark({
      kind: 'mark-scope',
      when: { kind: 'unknown' },
    });

    expect(result.series.nextUp).toBeNull();
    // S1 and S2 were done already (S2E5 stays skipped); S3 to S5 changed
    expect(numbers(result)).toEqual([3, 4, 5]);
    expect(result.toast).toEqual({
      title: 'Marked the whole series · I don’t remember when',
    });
    expect(result.placement?.series.library).toMatchObject({
      finished: true,
      watching: false,
    });

    const undone = await undo(result.undo);
    expect(undone.series).toEqual(before);
    expect(await records()).toEqual(recordsBefore);
  });

  it('unmarks a season and Undo puts every record back: undated, synced, the skip kept', async () => {
    const before = await me();
    const recordsBefore = await records();

    const result = await mark({ kind: 'unmark-scope', seasonNumber: 2 });

    // Next up moves back into Season 2: both walls change
    expect(numbers(result)).toEqual([2, 3]);
    expect(result.toast).toEqual({ title: 'Season 2 unmarked' });
    expect(result.undo).toHaveLength(1);
    expect(result.undo?.[0]?.kind).toBe('mark-episodes');

    const undone = await undo(result.undo);
    expect(undone.series).toEqual(before);
    expect(await records()).toEqual(recordsBefore);
  });

  it('marks Next up', async () => {
    const result = await mark({ kind: 'mark-next' });

    expect(result.series.nextUp).toEqual({ episodeNumber: 6, seasonNumber: 3 });
    expect(numbers(result)).toEqual([3]);
    expect(result.toast).toEqual({ title: 'Marked S03E05 · Just now' });
    expect(result.undo).toEqual([
      {
        episodes: [{ episodeNumber: 5, seasonNumber: 3 }],
        kind: 'unmark-episodes',
      },
    ]);
  });

  it('takes the series out of a list, and Undo puts it back', async () => {
    const before = await me();

    const result = await mark({
      kind: 'set-in-list',
      list: 'favorites',
      value: false,
    });

    expect(result.series.lists.favourite).toBe(false);
    expect(result.placement?.series.library.favourite).toBe(false);
    expect(result.seasons).toEqual([]);
    expect(result.toast).toEqual({
      title: 'Removed The Bear from your favourites',
    });
    expect(result.undo).toEqual([
      { kind: 'set-in-list', list: 'favorites', value: true },
    ]);

    expect((await undo(result.undo)).series).toEqual(before);
  });

  it('skips an episode with prefs, and Undo unskips it', async () => {
    const before = await me();

    const result = await mark({ kind: 'prefs', patch: { skip: ['S03E05'] } });

    expect(result.series.nextUp).toEqual({ episodeNumber: 6, seasonNumber: 3 });
    expect(numbers(result)).toEqual([3]);
    expect(result.toast).toEqual({ title: 'S03E05 Children skipped' });
    expect(result.undo).toEqual([
      { kind: 'prefs', patch: { unskip: ['S03E05'] } },
    ]);

    expect((await undo(result.undo)).series).toEqual(before);
  });

  it('stops a series: where it stopped, and Undo takes the stop back', async () => {
    const before = await me();

    const result = await mark({ kind: 'prefs', patch: { paused: 'stop' } });

    expect(result.series.remote.stop.latched).toBe(true);
    expect(result.placement?.series.stop.stopped).toBe(true);
    expect(result.toast).toEqual({ title: 'Stopped The Bear at S03E04' });
    expect(result.undo).toEqual([{ kind: 'prefs', patch: { paused: null } }]);

    expect((await undo(result.undo)).series).toEqual(before);
  });

  // The welcome's Stopped after…: history that ends there, in one request
  it('stops at an episode: later episodes off, stopped there, and Undo puts it all back', async () => {
    const before = await me();
    const recordsBefore = await records();

    const result = await mark({
      kind: 'stop-at',
      upTo: { episodeNumber: 3, seasonNumber: 2 },
    });

    expect(result.series.remote.stop.latched).toBe(true);
    expect(result.placement?.series.stop.stopped).toBe(true);
    expect(result.toast).toEqual({ title: 'Stopped The Bear at S02E03' });
    expect(result.undo?.at(-1)).toEqual({
      kind: 'prefs',
      patch: { paused: null },
    });
    await expectContract('series-marks', 'stop-at', result);

    expect((await undo(result.undo)).series).toEqual(before);
    expect(await records()).toEqual(recordsBefore);
  });

  it('a mark ends a stop, and its Undo stops the series again', async () => {
    await mark({ kind: 'prefs', patch: { paused: 'stop' } });
    const stopped = await me();

    const result = await mark({
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      kind: 'mark-episodes',
    });

    expect(result.series.remote.stop.latched).toBe(false);
    expect(result.toast).toEqual({
      title: 'Marked S03E05 Children · Just now · Watching again',
    });
    expect(result.undo).toEqual([
      {
        episodes: [{ episodeNumber: 5, seasonNumber: 3 }],
        kind: 'unmark-episodes',
      },
      { kind: 'prefs', patch: { paused: 'stop' } },
    ]);

    await expectContract('series-marks', 'mark-ended-stop', result);

    const undone = await undo(result.undo);
    expect(undone.series.remote.stop.latched).toBe(true);
    expect(undone.series).toEqual(stopped);
  });

  it('words a picked day in the viewer’s zone (`?tz=`), else in UTC', async () => {
    // 02:00 UTC on the stub's today: 18:00 the day before in Los Angeles
    const markOn = async (episodeNumber: number, query = '') =>
      (
        await mark(
          {
            episodes: [
              {
                episodeNumber,
                seasonNumber: 4,
                when: { kind: 'date', watchedAt: Date.UTC(2026, 10, 12, 2) },
              },
            ],
            kind: 'mark-episodes',
          },
          BEAR,
          query,
        )
      ).toast?.title;

    expect(await markOn(1)).toMatch(/^Marked S04E01 .+ · Today$/);
    expect(await markOn(2, '?tz=America/Los_Angeles')).toMatch(
      /^Marked S04E02 .+ · Yesterday$/,
    );
    expect(await markOn(3, '?tz=Not/AZone')).toMatch(
      /^Marked S04E03 .+ · Today$/,
    );
  });

  it('marks all of a 1,200-episode series season by season, and Undo unmarks it all', async () => {
    const LONG = '900003';
    const before = await me(LONG);

    const result = await mark(
      { kind: 'mark-scope', when: { kind: 'now' } },
      LONG,
    );

    expect(result.series.watchedCount).toBe(1200);
    expect(result.seasons).toHaveLength(24);
    expect(result.toast).toEqual({
      title: 'Marked the whole series · Just now',
    });
    expect(
      result.undo?.flatMap((command) =>
        command.kind === 'unmark-episodes' ? command.episodes : [],
      ),
    ).toHaveLength(1200);
    // about 0.8 MB, nearly all of it the 24 walls; a function answers 4.5 MB
    expect(JSON.stringify(result).length).toBeLessThan(1_000_000);

    expect((await undo(result.undo, LONG)).series).toEqual(before);
  });

  describe('words the toast from the press the app names (`via`)', () => {
    it('Seen it: the series by name', async () => {
      const result = await mark({
        kind: 'mark-scope',
        via: { press: 'markSeen' },
        when: { kind: 'unknown' },
      });

      expect(result.toast).toEqual({ title: 'Marked The Bear as seen' });
    });

    it('Mark next: the code alone, also as a one-episode mark', async () => {
      const result = await mark({
        episodes: [
          { episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } },
        ],
        kind: 'mark-episodes',
        via: { press: 'markNext' },
      });

      // without the press it is "Marked S03E05 Children · Just now"
      expect(result.toast).toEqual({ title: 'Marked S03E05 · Just now' });
    });

    it('Mark next that ends a stop still says Watching again', async () => {
      await mark({ kind: 'prefs', patch: { paused: 'stop' } });

      const result = await mark({
        kind: 'mark-next',
        via: { press: 'markNext' },
      });

      expect(result.toast).toEqual({
        title: 'Marked S03E05 · Just now · Watching again',
      });
    });

    it('Mark the 3 before too: counts them', async () => {
      const result = await mark({
        episodes: [5, 6, 7].map((episodeNumber) => ({
          episodeNumber,
          seasonNumber: 3,
          when: { kind: 'now' as const },
        })),
        kind: 'mark-episodes',
        via: { press: 'beforeToo' },
      });

      expect(result.toast).toEqual({
        title: 'Marked The 3 before · Just now',
      });
    });

    it('Mark the 3 before too, with release dates: the command’s own when', async () => {
      const result = await mark({
        episodes: [5, 6, 7].map((episodeNumber) => ({
          episodeNumber,
          seasonNumber: 3,
          when: { kind: 'release' as const, tzOffsetMinutes: 0 },
        })),
        kind: 'mark-episodes',
        via: { press: 'beforeToo' },
      });

      expect(result.toast).toEqual({
        title: 'Marked The 3 before · On release day',
      });
    });

    it('I’m up to…: its mark names the later episodes it unmarks', async () => {
      await mark({
        episodes: [7, 8].map((episodeNumber) => ({
          episodeNumber,
          seasonNumber: 3,
          when: { kind: 'now' as const },
        })),
        kind: 'mark-episodes',
      });

      const result = await mark({
        episodes: [
          {
            episodeNumber: 5,
            seasonNumber: 3,
            when: { kind: 'date', watchedAt: Date.UTC(2026, 10, 11, 12) },
          },
        ],
        kind: 'mark-episodes',
        via: {
          press: 'markUpTo',
          upTo: { episodeNumber: 5, seasonNumber: 3 },
          when: 'yesterday',
        },
      });

      expect(result.toast).toEqual({
        title: 'Marked up to S03E05 · Yesterday · unmarked S03E07–S03E08',
      });
      // the press changes the words only: Undo unmarks just the mark
      expect(result.undo).toEqual([
        {
          episodes: [{ episodeNumber: 5, seasonNumber: 3 }],
          kind: 'unmark-episodes',
        },
      ]);
    });

    it('I’m up to… from a press with no date (the welcome): no date words', async () => {
      await mark({
        episodes: [7, 8].map((episodeNumber) => ({
          episodeNumber,
          seasonNumber: 3,
          when: { kind: 'now' as const },
        })),
        kind: 'mark-episodes',
      });

      const result = await mark({
        episodes: [
          { episodeNumber: 5, seasonNumber: 3, when: { kind: 'unknown' } },
        ],
        kind: 'mark-episodes',
        via: {
          omitWhen: true,
          press: 'markUpTo',
          upTo: { episodeNumber: 5, seasonNumber: 3 },
          when: 'unknown',
        },
      });

      expect(result.toast).toEqual({
        title: 'Marked up to S03E05 · unmarked S03E07–S03E08',
      });
    });

    it('I’m up to… with nothing to mark: its unmark alone says the press', async () => {
      const result = await mark({
        episodes: [
          { episodeNumber: 3, seasonNumber: 3 },
          { episodeNumber: 4, seasonNumber: 3 },
        ],
        kind: 'unmark-episodes',
        via: {
          press: 'markUpTo',
          upTo: { episodeNumber: 2, seasonNumber: 3 },
          when: 'now',
        },
      });

      expect(result.toast).toEqual({
        title: 'Marked up to S03E02 · Just now · unmarked S03E03–S03E04',
      });
    });

    // Sat 7 Nov, 21:00: the stub's today is Thu 12 Nov
    const lastSaturday = Date.UTC(2026, 10, 7, 21);

    it('a picker answer: Last weekend, not the day it fell on', async () => {
      const result = await mark({
        episodes: [
          {
            episodeNumber: 1,
            seasonNumber: 4,
            when: { kind: 'date', watchedAt: lastSaturday },
          },
        ],
        kind: 'mark-episodes',
        via: { press: 'markEpisodes', when: 'weekend' },
      });

      expect(result.toast?.title).toMatch(/^Marked S04E01 .+ · Last weekend$/);
    });

    it('a picked day keeps the date’s words, the season it named its what', async () => {
      const result = await mark({
        episodes: [1, 2, 3].map((episodeNumber) => ({
          episodeNumber,
          seasonNumber: 4,
          when: { kind: 'date' as const, watchedAt: lastSaturday },
        })),
        kind: 'mark-episodes',
        via: { press: 'markEpisodes', seasonNumber: 4, when: 'day' },
      });

      expect(result.toast).toEqual({ title: 'Marked Season 4 · Sat' });
    });

    it('Use release dates after a season mark: the season, On release day', async () => {
      const result = await mark({
        episodes: [5, 6].map((episodeNumber) => ({
          episodeNumber,
          seasonNumber: 3,
          when: { kind: 'release' as const, tzOffsetMinutes: 0 },
        })),
        kind: 'mark-episodes',
        via: { press: 'markEpisodes', seasonNumber: 3, when: 'release' },
      });

      expect(result.toast).toEqual({
        title: 'Marked Season 3 · On release day',
      });
    });

    it('a picker answer naming the whole series: its name, its words', async () => {
      const result = await mark({
        episodes: [5, 6].map((episodeNumber) => ({
          episodeNumber,
          seasonNumber: 3,
          when: { kind: 'date' as const, watchedAt: lastSaturday },
        })),
        kind: 'mark-episodes',
        via: { press: 'markEpisodes', when: 'weekend', wholeSeries: true },
      });

      expect(result.toast).toEqual({
        title: 'Marked the whole series · Last weekend',
      });
    });

    it('a scope mark that changed nothing still says nothing', async () => {
      const result = await mark({
        kind: 'mark-scope',
        seasonNumber: 1,
        via: { press: 'markSeen' },
        when: { kind: 'unknown' },
      });

      expect(result.toast).toBeNull();
    });

    it('an Undo still says nothing', async () => {
      const unmarked = await mark({
        episodes: [{ episodeNumber: 6, seasonNumber: 2 }],
        kind: 'unmark-episodes',
      });
      const [restore] = unmarked.undo ?? [];
      expect(restore?.kind).toBe('mark-episodes');

      const undone = await mark({
        ...(restore as AppSeriesMarkInput),
        via: { press: 'markNext' },
      });

      expect(undone.toast).toBeNull();
      expect(undone.undo).toBeNull();
    });
  });

  describe('a failed write and a failed answer', () => {
    const write = {
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      kind: 'mark-episodes',
    } as const;

    /** The stub API, failing every request `fails` picks with a 500 */
    const failing = (fails: (init: RequestInit | undefined) => boolean) => {
      const stub = vi.mocked(fetch).getMockImplementation();
      vi.mocked(fetch).mockImplementation((input, init) =>
        fails(init)
          ? Promise.resolve(new Response('{}', { status: 500 }))
          : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
      );
      return () => vi.mocked(fetch).mockImplementation(stub ?? fetch);
    };

    const isWrite = (init: RequestInit | undefined) =>
      (init?.method ?? 'GET') !== 'GET';

    it('a write that saved but whose answer didn’t load is 502 Saved', async () => {
      let wrote = false;
      const restore = failing((init) => {
        const failed = wrote;
        wrote ||= isWrite(init);
        return failed;
      });

      const res = await post(BEAR, write);
      restore();

      expect(res.status).toBe(502);
      const body = await res.json();
      expect(body).toEqual({ error: 'Saved' });
      await expectContract('error', 'saved', body);
      // it did save: the app reads the series again, never takes it back
      expect((await me()).nextUp).toEqual({
        episodeNumber: 6,
        seasonNumber: 3,
      });
    });

    it('a refused write is 502 Failed, and nothing changed', async () => {
      const before = await me();
      const restore = failing(isWrite);

      const res = await post(BEAR, write);
      restore();

      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'Failed' });
      expect(await me()).toEqual(before);
    });
  });

  it('is the sign-out when the account went between the read and the write', async () => {
    answerApiReads([/\/watched\/batch$/], accountGone);
    const res = await post(BEAR, {
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      kind: 'mark-episodes',
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('rejects invalid commands with 400 InvalidRequest', async () => {
    const res = await post(BEAR, { kind: 'nope' });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'InvalidRequest' });
  });

  it('is 401 signed out', async () => {
    const res = await post(BEAR, { kind: 'mark-next' }, null);
    expect(res.status).toBe(401);
  });
});
