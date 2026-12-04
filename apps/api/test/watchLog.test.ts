import { describe, expect, it } from 'vitest';

import { getSeriesPrefs, updateSeriesPrefs } from '@/lib/db/prefs';
import {
  eraseMarks,
  recordMarks,
  recordScopeMark,
  type Writer,
} from '@/lib/watchLog';
import {
  SeasonNotAiredError,
  TooManyEpisodesError,
} from '@/lib/watchLog/errors';
import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import { seedWatched } from './library';
import { seedUser, USER_ID } from './seed';
import { listItems } from './stream';

// Module caches keep TMDB series between tests: one show id per test
let nextShow = 7800;
const newShow = () => {
  nextShow += 1;
  fakeShow({
    id: nextShow,
    seasons: [
      { airDate: '2020-01-01', episodes: 3 },
      { airDate: '2099-01-01', aired: 0, episodes: 2 },
    ],
  });
  seedUser();
  return nextShow;
};

const mark = (show: number, episode: number) => ({
  episode: {
    airDate: '2020-01-01',
    episodeNumber: episode,
    runtime: 30,
    seasonNumber: 1,
    stillPath: null,
    title: `Episode ${episode}`,
  },
  tvSeries: { id: show, posterPath: '/p.jpg', slug: 'show', title: 'Show' },
  watchedAt: Date.UTC(2025, 0, 1),
});

const codes = () =>
  db
    .dump('Watched')
    .map((row) => `S${row.seasonNumber}E${row.episodeNumber}`)
    .sort();

const listed = () =>
  listItems(USER_ID)
    .map((item) => String(item.sk))
    .filter((sk) => sk.startsWith('LIST#'));

const stopAndSkip = (show: number) =>
  updateSeriesPrefs(USER_ID, show, {
    paused: 'stop',
    skip: ['S01E01', 'S01E02'],
  });

describe('recordMarks: what follows the write, per writer', () => {
  it.each<[Writer, { paused: string | null; placed: boolean }]>([
    // new watching ends a stop as Keep; restoring history leaves it
    ['viewer', { paused: 'keep', placed: true }],
    ['restore', { paused: 'stop', placed: true }],
    ['import', { paused: 'stop', placed: false }],
    ['scrobble', { paused: 'keep', placed: false }],
  ])('%s', async (writer, expected) => {
    const show = newShow();
    await stopAndSkip(show);

    const items = await recordMarks(USER_ID, [mark(show, 1), mark(show, 1)], {
      writer,
    });

    expect(items).toHaveLength(1);
    expect(codes()).toEqual(['S1E1']);
    const prefs = await getSeriesPrefs(USER_ID, show);
    expect(prefs.skipped).toEqual(['S01E02']);
    expect(prefs.paused).toBe(expected.paused);
    expect(listed()).toEqual(
      expected.placed ? [`LIST#IN_PROGRESS#ITEM#${show}`] : [],
    );
  });

  it('an import that reads its own skips clears only those', async () => {
    const show = newShow();
    await stopAndSkip(show);

    await recordMarks(USER_ID, [mark(show, 1), mark(show, 2)], {
      unskipped: async () => new Map([[show, new Set(['S01E02'])]]),
      writer: 'import',
    });

    expect((await getSeriesPrefs(USER_ID, show)).skipped).toEqual(['S01E01']);
  });
});

describe('a new watch of the season you wait for ends the wait', () => {
  const SYNC_TAG = 'netflix-sync:3f8a1a52-6a8a-4c39-9f0e-6f1d2b9d7c11';
  const CSV_IMPORT = '3f8a1a52-6a8a-4c39-9f0e-6f1d2b9d7c11';
  const waitFor = (show: number, season: number) =>
    updateSeriesPrefs(USER_ID, show, {
      waitSeason: { season, until: '2099-01-29' },
    });
  const later = () => ({ ...mark(nextShow, 2), watchedAt: Date.now() + 1000 });
  const waitOf = async (show: number) =>
    (await getSeriesPrefs(USER_ID, show)).waitSeason;

  it.each<
    [string, Parameters<typeof recordMarks>[2], string | undefined, boolean]
  >([
    ['a mark here', { writer: 'viewer' }, undefined, true],
    ['a Plex scrobble', { writer: 'scrobble' }, undefined, true],
    ['a service sync', { writer: 'import' }, SYNC_TAG, true],
    ['a CSV import', { writer: 'import' }, CSV_IMPORT, false],
    ['Undo putting a mark back', { writer: 'restore' }, undefined, false],
  ])('%s: ended %s', async (_, options, importId, ends) => {
    const show = newShow();
    await waitFor(show, 1);
    await recordMarks(
      USER_ID,
      [{ ...later(), ...(importId && { importId }) }],
      options,
    );
    const wait = await waitOf(show);
    if (ends) {
      expect(wait).toBeNull();
    } else {
      expect(wait).toMatchObject({ season: 1, until: '2099-01-29' });
    }
  });

  it('a watch dated before you chose to wait, or of another season, leaves it', async () => {
    const show = newShow();
    await waitFor(show, 1);
    await recordMarks(USER_ID, [mark(show, 1)], { writer: 'viewer' });
    expect(await waitOf(show)).toMatchObject({ season: 1 });

    await waitFor(show, 2);
    await recordMarks(USER_ID, [later()], { writer: 'viewer' });
    expect(await waitOf(show)).toMatchObject({ season: 2 });
  });

  it('a sync over many shows with no waits writes nothing for waits: the prefs are read once', async () => {
    const shows = [newShow(), newShow(), newShow(), newShow(), newShow()];
    const before = db.calls.length;
    await recordMarks(
      USER_ID,
      shows.map((show) => ({
        ...mark(show, 1),
        importId: SYNC_TAG,
        watchedAt: Date.now() + 1000,
      })),
      { writer: 'import' },
    );
    const waitWrites = db.calls
      .slice(before)
      .filter((command) =>
        JSON.stringify(command.input).includes('waitSeason'),
      );
    expect(waitWrites).toEqual([]);
  });

  it('a special leaves it, and a show without prefs gets none', async () => {
    const show = newShow();
    await recordMarks(USER_ID, [later()], { writer: 'viewer' });
    expect(
      db.dump('Lists').filter((item) => String(item.sk).startsWith('PREF#')),
    ).toEqual([]);
    await waitFor(show, 1);
    const special = {
      ...later(),
      episode: { ...later().episode, seasonNumber: 0 },
    };
    await recordMarks(USER_ID, [special], { writer: 'viewer' });
    expect(await waitOf(show)).toMatchObject({ season: 1 });
  });
});

describe('a snooze ends by new watching (row 15)', () => {
  const SYNC_TAG = 'netflix-sync:3f8a1a52-6a8a-4c39-9f0e-6f1d2b9d7c11';
  const CSV_IMPORT = '3f8a1a52-6a8a-4c39-9f0e-6f1d2b9d7c11';
  const snooze = (show: number) =>
    updateSeriesPrefs(USER_ID, show, { paused: 'snooze' });
  /** Episode 2, watched before the snooze (2025) or after it */
  const watch = (show: number, after: boolean) => ({
    ...mark(show, 2),
    ...(after && { watchedAt: Date.now() + 1000 }),
  });
  const expectSnoozed = async (show: number, snoozed: boolean) => {
    const prefs = await getSeriesPrefs(USER_ID, show);
    if (snoozed) {
      expect(prefs).toMatchObject({ paused: 'snooze' });
      expect(prefs.snoozedUntil).toBeGreaterThan(Date.now());
    } else {
      expect(prefs).toMatchObject({ paused: 'keep', snoozedUntil: null });
    }
  };

  it.each<
    [
      string,
      Parameters<typeof recordMarks>[2],
      string | undefined,
      boolean,
      boolean,
    ]
  >([
    // the press is present-day action, whatever date it carries
    ['a back-dated mark here', { writer: 'viewer' }, undefined, false, true],
    [
      'a back-dated Plex scrobble',
      { writer: 'scrobble' },
      undefined,
      false,
      true,
    ],
    [
      'a service sync of a newer watch',
      { writer: 'import' },
      SYNC_TAG,
      true,
      true,
    ],
    // history synced late can't undo it
    [
      'a service sync of an older watch',
      { writer: 'import' },
      SYNC_TAG,
      false,
      false,
    ],
    [
      'a CSV import of a newer watch',
      { writer: 'import' },
      CSV_IMPORT,
      true,
      false,
    ],
    [
      'Undo putting a newer mark back',
      { writer: 'restore' },
      undefined,
      true,
      false,
    ],
  ])('%s: ended %s', async (_, options, importId, after, ends) => {
    const show = newShow();
    await snooze(show);

    await recordMarks(
      USER_ID,
      [{ ...watch(show, after), ...(importId && { importId }) }],
      options,
    );

    await expectSnoozed(show, !ends);
  });

  it('a sync that reads its own skips ends it too', async () => {
    const show = newShow();
    await snooze(show);

    await recordMarks(USER_ID, [{ ...watch(show, true), importId: SYNC_TAG }], {
      unskipped: async () => new Map(),
      writer: 'import',
    });

    await expectSnoozed(show, false);
  });

  it('a service sync never ends a stop', async () => {
    const show = newShow();
    await updateSeriesPrefs(USER_ID, show, { paused: 'stop' });

    await recordMarks(USER_ID, [{ ...watch(show, true), importId: SYNC_TAG }], {
      writer: 'import',
    });

    expect((await getSeriesPrefs(USER_ID, show)).paused).toBe('stop');
  });
});

describe('recordScopeMark', () => {
  it('writes the aired episodes left, and answers undefined for a show TMDB lacks', async () => {
    const show = newShow();
    seedWatched(USER_ID, show, [[1, 1]]);

    const items = await recordScopeMark(
      USER_ID,
      { seriesId: show },
      { watchProvider: Promise.resolve(null), when: { watchedAt: 1 } },
    );

    expect(items?.map((item) => item.episodeNumber)).toEqual([1, 2, 3]);
    expect(codes()).toEqual(['S1E1', 'S1E2', 'S1E3']);
    expect(
      await recordScopeMark(
        USER_ID,
        { seriesId: 1 },
        { watchProvider: null, when: { watchedAt: 1 } },
      ),
    ).toBeUndefined();
  });

  it('throws its own errors, before anything is written', async () => {
    const show = newShow();
    await expect(
      recordScopeMark(
        USER_ID,
        { seasonNumber: 2, seriesId: show },
        { watchProvider: null, when: { watchedAt: 1 } },
      ),
    ).rejects.toBeInstanceOf(SeasonNotAiredError);

    nextShow += 1;
    fakeShow({
      id: nextShow,
      seasons: [{ airDate: '1980-01-01', episodes: 1001 }],
    });
    await expect(
      recordScopeMark(
        USER_ID,
        { seriesId: nextShow },
        { watchProvider: null, when: { watchedAt: 1 } },
      ),
    ).rejects.toBeInstanceOf(TooManyEpisodesError);
    expect(codes()).toEqual([]);
  });
});

describe('eraseMarks', () => {
  it('erases episodes or a scope, leaves the prefs and places the show', async () => {
    const show = newShow();
    seedWatched(USER_ID, show, [
      [0, 1],
      [1, 1],
      [1, 2],
    ]);
    await stopAndSkip(show);

    expect(
      await eraseMarks(USER_ID, {
        episodes: [{ episodeNumber: 1, seasonNumber: 1, seriesId: show }],
      }),
    ).toBe(true);
    expect(codes()).toEqual(['S0E1', 'S1E2']);
    expect(listed()).toEqual([`LIST#IN_PROGRESS#ITEM#${show}`]);

    expect(await eraseMarks(USER_ID, { seriesId: show })).toBe(true);
    expect(codes()).toEqual(['S0E1']);
    expect(listed()).toEqual([]);
    expect(await getSeriesPrefs(USER_ID, show)).toMatchObject({
      paused: 'stop',
      skipped: ['S01E01', 'S01E02'],
    });
    expect(await eraseMarks(USER_ID, { seriesId: 1 })).toBe(false);
  });
});
