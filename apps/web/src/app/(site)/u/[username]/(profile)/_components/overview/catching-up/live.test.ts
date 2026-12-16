import type { CatchingUpItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import type { SeriesBase } from '@/lib/marking/types';
import type { UpNextProof } from '@/lib/marking/upNext';
import { runPlan } from '@/lib/profile/runway';
import { liveCatchingUp, needsFreshRun } from './live';

const codes = (season: number, from: number, count: number) =>
  Array.from(
    { length: count },
    (_, index) =>
      `S${String(season).padStart(2, '0')}E${String(from + index).padStart(2, '0')}`,
  );

/** The owner's row: 84 waiting, the API's eight codes from S01E07 */
const item = (over: Partial<CatchingUpItem> = {}): CatchingUpItem => ({
  episodeRuntimes: [44, 44, 44, 44, 44, 44, 44, 44],
  episodes: codes(1, 7, 8),
  nextUp: 'S01E07',
  posterImage: '',
  runtime: 44,
  runtimeMinutes: 3686,
  runway: null,
  seriesId: 1,
  slug: 'long-show',
  title: 'Long Show',
  waiting: 84,
  ...over,
});

/**
 * The show in the store: season 1 has 90 aired, E01 to E06 seen before the
 * overview was read (`seen`), so 84 from E07 waiting
 */
const view = (
  watched: ReadonlyArray<string>,
  skipped: ReadonlyArray<string> = [],
  seasons: SeriesBase['seasons'] = [
    { airedEpisodeCount: 90, episodeCount: 90, seasonNumber: 1 },
  ],
  seen: ReadonlyArray<string> = codes(1, 1, 6),
): SeriesBase => ({
  over: false,
  prefs: null,
  seasons,
  seriesId: 1,
  skipped: skipped as SeriesBase['skipped'],
  status: null,
  watched: Object.fromEntries(
    [...seen, ...watched].map((code) => [code, { runtime: 44, watchedAt: 1 }]),
  ),
});

/** A row of four waiting: season 1 has ten, E01 to E06 seen */
const SHORT = item({ episodes: codes(1, 7, 4), waiting: 4 });
const TEN: SeriesBase['seasons'] = [
  { airedEpisodeCount: 10, episodeCount: 10, seasonNumber: 1 },
];

/** The show's Up next item on season 1 (all out), without its minutes */
const proofOf = (aired: number, over: Partial<UpNextProof> = {}) => ({
  allOutSeasons: [1],
  season: { airedCount: aired, episodeCount: aired, seasonNumber: 1 },
  ...over,
});

describe('liveCatchingUp', () => {
  it('is the server item while the store agrees with it', () => {
    const server = item();
    expect(liveCatchingUp(server, undefined, undefined)).toBe(server);
    expect(liveCatchingUp(server, view([]), undefined)).toBe(server);
  });

  it('is the server item on a seed a day behind on the season', () => {
    const behind = view(
      [],
      [],
      [{ airedEpisodeCount: 89, episodeCount: 89, seasonNumber: 1 }],
    );
    const server = item();
    expect(liveCatchingUp(server, behind, proofOf(90))).toBe(server);
    // the codes sent prove their own episodes
    const short = view(
      [],
      [],
      [{ airedEpisodeCount: 9, episodeCount: 9, seasonNumber: 1 }],
    );
    expect(liveCatchingUp(SHORT, short, undefined)).toBe(SHORT);
  });

  it('is the server item on a seed a day behind on a later season airing', () => {
    // 84 waiting: S01E07 to E80 and S02E01 to E10, S02E10 out today
    const server = item({ lastWaiting: 'S02E10' });
    const seasons = (aired: number): SeriesBase['seasons'] => [
      { airedEpisodeCount: 80, episodeCount: 80, seasonNumber: 1 },
      { airedEpisodeCount: aired, episodeCount: 12, seasonNumber: 2 },
    ];
    expect(liveCatchingUp(server, view([], [], seasons(10)), undefined)).toBe(
      server,
    );
    expect(liveCatchingUp(server, view([], [], seasons(9)), undefined)).toBe(
      server,
    );
  });

  it('counts a mark past the run, its time then not known', () => {
    expect(liveCatchingUp(item(), view(['S01E40']), undefined)).toMatchObject({
      episodes: codes(1, 7, 8),
      runtimeMinutes: null,
      waiting: 83,
    });
  });

  it('sums the time again from Up next’s minutes when it has every one', () => {
    const proof = proofOf(90, { seasonRuntimes: Array(90).fill(44) });
    expect(
      liveCatchingUp(item(), view(['S01E40']), proof)?.runtimeMinutes,
    ).toBe(83 * 44);
  });

  it('moves the run on past the marked episodes: count, time and Next up follow', () => {
    const live = liveCatchingUp(item(), view(codes(1, 7, 4)), undefined);
    expect(live).toMatchObject({
      // the four codes left, then the store's next open ones (no runtime sent)
      episodeRuntimes: [44, 44, 44, 44, 0, 0, 0, 0],
      episodes: codes(1, 11, 8),
      nextUp: 'S01E11',
      runtimeMinutes: 3686 - 4 * 44,
      waiting: 80,
    });
  });

  it('plans the next chips into the freed spots, and +N follows', () => {
    const before = runPlan(item());
    expect(before.chips.map((chip) => chip.label)).toEqual([
      'E07',
      'E08',
      'E09',
      'E10',
    ]);
    expect(before.more.wide).toBe(80);
    const live = liveCatchingUp(item(), view(codes(1, 7, 4)), undefined);
    const after = runPlan(live ?? item());
    expect(after.chips.map((chip) => chip.label)).toEqual([
      'E11',
      'E12',
      'E13',
      'E14',
    ]);
    expect(after.more.wide).toBe(76);
  });

  it('counts a skipped episode as done, and takes each one’s own runtime off', () => {
    const live = liveCatchingUp(
      item({ episodeRuntimes: [40, 60, 44, 44, 44, 44, 44, 44] }),
      view(['S01E07'], ['S01E08']),
      undefined,
    );
    expect(live).toMatchObject({
      episodes: codes(1, 9, 8),
      runtimeMinutes: 3686 - 100,
      waiting: 82,
    });
  });

  it('says no time once a marked episode’s runtime is unknown', () => {
    const live = liveCatchingUp(
      item({ episodeRuntimes: [0, 44, 44, 44, 44, 44, 44, 44] }),
      view(['S01E07']),
      undefined,
    );
    expect(live?.runtimeMinutes).toBeNull();
  });

  it('crosses into the next season the API sent', () => {
    const server = item({
      episodes: [...codes(1, 9, 2), ...codes(2, 1, 6)],
      nextUp: 'S01E09',
      waiting: 30,
    });
    const live = liveCatchingUp(
      server,
      view(
        codes(1, 9, 2),
        [],
        [
          { airedEpisodeCount: 10, episodeCount: 10, seasonNumber: 1 },
          { airedEpisodeCount: 28, episodeCount: 28, seasonNumber: 2 },
        ],
        codes(1, 1, 8),
      ),
      undefined,
    );
    expect(live?.nextUp).toBe('S02E01');
    const plan = runPlan(live ?? server);
    expect(plan.chips[0]?.code).toBe('S02E01');
    expect(plan.more.season).toBe(2);
  });

  it('goes on from the store once every code sent is marked, never a run of none', () => {
    const live = liveCatchingUp(item(), view(codes(1, 7, 8)), undefined);
    expect(live).toMatchObject({
      episodes: codes(1, 15, 8),
      nextUp: 'S01E15',
      runtimeMinutes: 3686 - 8 * 44,
      waiting: 76,
    });
    const plan = runPlan(live ?? item());
    expect(plan.chips.map((chip) => chip.label)).toEqual([
      'E15',
      'E16',
      'E17',
      'E18',
    ]);
    expect(plan.more).toMatchObject({ season: 1, wide: 72 });
    // a mark past the codes sent counts too; its runtime isn't known
    const past = liveCatchingUp(item(), view(codes(1, 7, 9)), undefined);
    expect(past).toMatchObject({
      nextUp: 'S01E16',
      runtimeMinutes: null,
      waiting: 75,
    });
  });

  it('takes back the episodes an Undo opened again before a refreshed item', () => {
    // the overview was read after E07 to E14 were marked; then Undo
    const fresh = item({
      episodes: codes(1, 15, 8),
      nextUp: 'S01E15',
      runtimeMinutes: 76 * 44,
      waiting: 76,
    });
    const live = liveCatchingUp(fresh, view([]), undefined);
    expect(live).toMatchObject({
      episodes: codes(1, 7, 8),
      nextUp: 'S01E07',
      // E07 to E14's runtimes aren't in this item
      runtimeMinutes: null,
      waiting: 84,
    });
    expect(needsFreshRun(fresh, view([]), undefined)).toBe(true);
  });

  it('leaves Catching up once fewer than three are waiting', () => {
    expect(
      liveCatchingUp(SHORT, view(codes(1, 7, 2), [], TEN), undefined),
    ).toBeNull();
    expect(
      liveCatchingUp(SHORT, view(codes(1, 7, 4), [], TEN), undefined),
    ).toBeNull();
  });

  it('leaves for Almost done once its all-out season is one or two from the end', () => {
    const almost = view(['S01E07', 'S01E08'], [], TEN);
    expect(liveCatchingUp(SHORT, almost, proofOf(10))).toBeNull();
  });
});

describe('needsFreshRun', () => {
  it('not while the server item is untouched', () => {
    expect(needsFreshRun(item(), view([]), undefined)).toBe(false);
    expect(needsFreshRun(item(), undefined, undefined)).toBe(false);
  });

  it('not while some code sent is left (the store carries the run on)', () => {
    expect(needsFreshRun(item(), view(codes(1, 7, 4)), undefined)).toBe(false);
    expect(needsFreshRun(item(), view(codes(1, 7, 7)), undefined)).toBe(false);
  });

  it('once the marks use up every code the API sent', () => {
    expect(needsFreshRun(item(), view(codes(1, 7, 8)), undefined)).toBe(true);
  });

  it('once the show leaves Catching up (too few waiting, or none)', () => {
    expect(needsFreshRun(SHORT, view(['S01E07'], [], TEN), undefined)).toBe(
      false,
    );
    expect(needsFreshRun(SHORT, view(codes(1, 7, 2), [], TEN), undefined)).toBe(
      true,
    );
    expect(needsFreshRun(SHORT, view(codes(1, 7, 4), [], TEN), undefined)).toBe(
      true,
    );
  });
});
