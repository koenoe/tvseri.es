import type { LibraryItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { toTileView, watchingFacts } from './tileView';

const NOW = Date.UTC(2026, 10, 13);
const THIS_YEAR = Date.UTC(2026, 2, 15);
const LAST_YEAR = Date.UTC(2025, 5, 2);

const item = (patch: Partial<LibraryItem> = {}): LibraryItem => ({
  addedAt: THIS_YEAR,
  facts: {
    hasAired: true,
    renewedSeason: 3,
    seasonCount: 2,
    status: 'Returning Series',
    totalRuntime: 540,
    type: 'Scripted',
  },
  finishedAt: null,
  id: 1,
  on: {
    favourite: false,
    finished: false,
    stopped: false,
    watching: false,
    watchlist: false,
  },
  posterImage: 'https://image.example.com/p.jpg',
  progress: null,
  slug: 'the-bear',
  stoppedAt: null,
  title: 'The Bear',
  ...patch,
});

const progress = (patch: Partial<NonNullable<LibraryItem['progress']>>) => ({
  aired: 10,
  airing: false,
  lastSeason: 2,
  lastWatched: 'S02E05',
  next: 'S02E06',
  total: 10,
  toWatch: 5,
  watched: 5,
  ...patch,
});

describe('toTileView heart', () => {
  const favourite = item({ on: { ...item().on, favourite: true } });

  it.each([
    ['watching', true],
    ['watchlist', true],
    ['finished', true],
    ['stopped', true],
    ['all', true],
    // every tile on Favourites is one
    ['favourites', false],
  ] as const)('%s: a heart on a favourite: %s', (shelf, shown) => {
    expect(toTileView(favourite, shelf, NOW).heart).toBe(shown);
    expect(toTileView(item(), shelf, NOW).heart).toBe(false);
  });
});

describe('toTileView on Watching', () => {
  it('draws the next code, what is left and the progress line', () => {
    const view = toTileView(item({ progress: progress({}) }), 'watching', NOW);
    expect(view.code).toBe('S02E06');
    expect(view.meta).toEqual([{ kind: 'plain', text: '5 to go' }]);
    expect(view.line).toEqual({ aired: 100, watched: 50 });
    expect(view.historySeason).toBe(2);
  });

  it('fills done, skipped included: 5 watched and 3 skipped of 10', () => {
    const view = toTileView(
      item({ progress: progress({ toWatch: 2 }) }),
      'watching',
      NOW,
    );
    expect(view.line).toEqual({ aired: 100, watched: 80 });
  });

  it('says a new episode is airing', () => {
    const view = toTileView(
      item({
        progress: progress({
          aired: 2,
          airing: true,
          total: 8,
          toWatch: 1,
          watched: 1,
        }),
      }),
      'watching',
      NOW,
    );
    expect(view.meta[0]?.text).toBe('1 new · airing');
    expect(view.line).toEqual({ aired: 25, watched: 12.5 });
  });

  it('says what a season waited for in full waits for: all of it out, and when', () => {
    const waiting = (date: string | null, count?: number) =>
      toTileView(
        item({
          progress: progress({
            airing: true,
            toWatch: 7,
            waiting: { date, ...(count !== undefined && { count }) },
          }),
        }),
        'watching',
        NOW,
      ).meta;
    expect(waiting('2026-12-18', 10)).toEqual([
      {
        kind: 'binge',
        narrow: { below: 155, text: 'Fri Dec 18' },
        spoken: 'Waiting to binge: all 10 out Friday December 18',
        text: 'All 10 out Fri Dec 18',
      },
    ]);
    expect(waiting(null, 10)).toEqual([
      {
        kind: 'binge',
        narrow: { below: 165, text: 'No date yet' },
        spoken: 'Waiting to binge: all 10 out, date to come',
        text: 'All 10 out: date to come',
      },
    ]);
    // the season's size unknown (its read failed)
    expect(waiting('2026-12-18')[0]?.text).toBe('All out Fri Dec 18');
    // the next episode isn't asked for: no code badge beside the wait
    expect(
      toTileView(
        item({ progress: progress({ waiting: { date: null } }) }),
        'watching',
        NOW,
      ).code,
    ).toBeNull();
  });

  it('says a snoozed series is back on a day, over its wait', () => {
    const snoozed = (snoozedUntil?: number) =>
      toTileView(
        item({
          on: { ...item().on, snoozed: true, watching: true },
          progress: progress({ waiting: { count: 8, date: '2026-12-18' } }),
          snoozedUntil,
        }),
        'watching',
        NOW,
      ).meta;
    // never more than three months off, so the day is enough
    expect(snoozed(Date.UTC(2027, 2, 5, 21))).toEqual([
      {
        bare: true,
        kind: 'snoozed',
        narrow: { below: 165, text: 'Back Mar 5' },
        text: 'Snoozed · back Mar 5',
      },
      expect.objectContaining({ kind: 'binge', text: 'All 8 out Fri Dec 18' }),
    ]);
    // an API before it sends no date
    expect(snoozed()[0]).toEqual({ kind: 'snoozed', text: 'Snoozed' });
    // the next episode isn't asked for: no code badge beside the snooze
    expect(
      toTileView(
        item({ on: { ...item().on, snoozed: true, watching: true } }),
        'watching',
        NOW,
      ).code,
    ).toBeNull();
  });

  it('is up to date with nothing left', () => {
    const view = toTileView(
      item({ progress: progress({ next: null, toWatch: 0 }) }),
      'watching',
      NOW,
    );
    expect(view.code).toBeNull();
    expect(view.meta[0]?.text).toBe('Up to date');
  });
});

describe('toTileView on the other shelves', () => {
  it('Watchlist: hours and status, a miniseries as such', () => {
    expect(toTileView(item(), 'watchlist', NOW).meta).toEqual([
      { kind: 'runtime', text: '9h' },
      { kind: 'ongoing', text: 'S03 renewed' },
    ]);
    const mini = item({
      facts: {
        hasAired: true,
        seasonCount: 1,
        status: 'Ended',
        totalRuntime: 45,
        type: 'Miniseries',
      },
    });
    expect(toTileView(mini, 'watchlist', NOW).meta).toEqual([
      { kind: 'runtime', text: '45m' },
      { kind: 'ended', text: 'Miniseries' },
    ]);
    expect(toTileView(item({ facts: null }), 'watchlist', NOW).meta).toEqual(
      [],
    );
  });

  it('Finished: the date this year, the year before', () => {
    expect(
      toTileView(item({ finishedAt: THIS_YEAR }), 'finished', NOW).meta,
    ).toEqual([{ kind: 'finished', text: 'Finished Mar 15' }]);
    expect(
      toTileView(item({ finishedAt: LAST_YEAR }), 'finished', NOW).meta,
    ).toEqual([{ kind: 'finished', text: 'Finished Jun 2025' }]);
  });

  it('says "Seen, no date" for a show finished without dates', () => {
    expect(
      toTileView(
        item({ finishedAt: THIS_YEAR, undated: true }),
        'finished',
        NOW,
      ).meta,
    ).toEqual([{ kind: 'seen', text: 'Seen, no date' }]);
  });

  it('Favourites: finished or the season being watched', () => {
    const finished = toTileView(
      item({ finishedAt: LAST_YEAR }),
      'favourites',
      NOW,
    );
    expect(finished.meta[0]?.text).toBe('Finished Jun 2025');
    const watching = toTileView(
      item({
        on: {
          favourite: true,
          finished: false,
          stopped: false,
          watching: true,
          watchlist: false,
        },
        progress: progress({}),
      }),
      'favourites',
      NOW,
    );
    expect(watching.meta).toEqual([{ kind: 'watching', text: 'Watching S02' }]);
    expect(watching.code).toBeNull();
    expect(watching.line).toBeNull();
  });

  describe('Stopped: where and the month, every year alike', () => {
    const stopped = (at: number, code = 'S03E02') =>
      item({
        on: { ...item().on, stopped: true },
        stoppedAt: { at, code },
      });
    // read "Stopped at S03E02, March 2026"; the month drops whole first
    const LINE = (month: string, code = 'S03E02') => [
      { kind: 'stopped', spoken: `Stopped at ${code}`, text: code },
      { kind: 'plain', spoken: `, ${SPOKEN[month]}`, text: month },
    ];
    const SPOKEN: Readonly<Record<string, string>> = {
      'Jun 2025': 'June 2025',
      'Mar 2026': 'March 2026',
    };

    it('reads its place and month on Stopped', () => {
      expect(toTileView(stopped(THIS_YEAR), 'stopped', NOW).meta).toEqual(
        LINE('Mar 2026'),
      );
      expect(toTileView(stopped(LAST_YEAR), 'stopped', NOW).meta).toEqual(
        LINE('Jun 2025'),
      );
    });

    it('says Stopped alone when nothing regular of it was watched', () => {
      const unplaced = item({ on: { ...item().on, stopped: true } });
      expect(toTileView(unplaced, 'stopped', NOW).meta).toEqual([
        { kind: 'stopped', text: 'Stopped' },
      ]);
    });

    it('a stopped favourite keeps its heart there, and its stop on Favourites', () => {
      const favourite = item({
        on: { ...item().on, favourite: true, stopped: true },
        stoppedAt: { at: LAST_YEAR, code: 'S02E03' },
      });
      expect(toTileView(favourite, 'stopped', NOW).heart).toBe(true);
      expect(toTileView(favourite, 'favourites', NOW).meta).toEqual(
        LINE('Jun 2025', 'S02E03'),
      );
    });
  });

  it('All shows: one state, the strongest first', () => {
    const on = (patch: Partial<LibraryItem['on']>) =>
      toTileView(
        item({
          on: {
            favourite: true,
            finished: false,
            stopped: false,
            watching: false,
            watchlist: false,
            ...patch,
          },
        }),
        'all',
        NOW,
      ).meta;
    expect(on({ watching: true })).toEqual([
      { kind: 'watching', text: 'Watching' },
    ]);
    // a snoozed series is on Watching too: the snooze says more
    expect(on({ snoozed: true, watching: true })).toEqual([
      { kind: 'snoozed', text: 'Snoozed' },
    ]);
    expect(on({ stopped: true })).toEqual([
      { kind: 'stopped', text: 'Stopped' },
    ]);
    expect(on({ upToDate: true, watchlist: true })).toEqual([
      { kind: 'upToDate', text: 'Up to date' },
    ]);
    expect(on({ finished: true })).toEqual([
      { kind: 'finished', text: 'Finished' },
    ]);
    expect(on({ watchlist: true })).toEqual([
      { kind: 'watchlist', text: 'Watchlist' },
    ]);
    expect(on({})).toEqual([{ kind: 'favourite', text: 'Favourite' }]);
  });

  describe('Up to date: when the series is back', () => {
    const upToDate = (returns: LibraryItem['returns']) =>
      toTileView(
        item({ on: { ...item().on, upToDate: true }, returns }),
        'up-to-date',
        NOW,
      ).meta;

    it('names the day of the next episode, the day alone on a phone', () => {
      expect(upToDate({ date: '2026-12-04', season: 5 })).toEqual([
        {
          kind: 'nextEpisode',
          narrow: { below: 185, text: 'Fri Dec 4' },
          spoken: 'Next episode Friday December 4',
          text: 'Next episode Fri Dec 4',
        },
      ]);
      expect(upToDate({ date: '2027-03-04', season: 5 })).toEqual([
        {
          kind: 'nextEpisode',
          narrow: { below: 185, text: 'Mar 4, 2027' },
          spoken: 'Next episode Thursday March 4, 2027',
          text: 'Next episode Mar 4, 2027',
        },
      ]);
    });

    it('says when it is probably back without a date', () => {
      expect(
        upToDate({
          estimate: {
            basis: { count: 3, kind: 'gaps', max: 13, min: 11 },
            centre: '2027-03',
            confidence: 'high',
            late: false,
            window: { from: '2027-02', to: '2027-04' },
          },
          season: 5,
        }),
      ).toEqual([
        {
          bare: true,
          kind: 'ongoing',
          spoken: 'Season 5, probably March 2027, high confidence',
          text: 'S05 · Mar 2027',
        },
      ]);
    });

    it('says a renewal with no guess has no date yet', () => {
      expect(upToDate({ estimate: null, season: 5 })).toEqual([
        {
          bare: true,
          kind: 'ongoing',
          spoken: 'Renewed, no date yet',
          text: 'Renewed',
        },
      ]);
    });

    it('falls back to the status when no coming season is known', () => {
      expect(
        toTileView(
          item({
            facts: { ...item().facts!, renewedSeason: null },
            on: { ...item().on, upToDate: true },
          }),
          'up-to-date',
          NOW,
        ).meta,
      ).toEqual([{ kind: 'ongoing', text: 'Returning' }]);
    });
  });

  it('Favourites: up to date or snoozed', () => {
    const favourite = (patch: Partial<LibraryItem['on']>) =>
      toTileView(
        item({ on: { ...item().on, favourite: true, ...patch } }),
        'favourites',
        NOW,
      ).meta;
    expect(favourite({ upToDate: true })).toEqual([
      { kind: 'upToDate', text: 'Up to date' },
    ]);
    expect(favourite({ snoozed: true, watching: true })).toEqual([
      { kind: 'snoozed', text: 'Snoozed' },
    ]);
  });

  it('names the rail letter without the article', () => {
    expect(toTileView(item(), 'all', NOW).initial).toBe('b');
    expect(toTileView(item({ title: '11.22.63' }), 'all', NOW).initial).toBe(
      '#',
    );
  });

  it('keeps an unknown show markable and opens its first season', () => {
    const view = toTileView(item({ facts: null }), 'finished', NOW);
    expect(view.hasAired).toBe(true);
    expect(view.historySeason).toBe(1);
  });
});

describe('watchingFacts: the one Watching line, server tile and live tile', () => {
  const text = (state: Parameters<typeof watchingFacts>[0]) =>
    watchingFacts(state).map((fact) => fact.text);

  it('says what is left, airing, up to date or waiting', () => {
    expect(text({ progress: { airing: false, toWatch: 5 } })).toEqual([
      '5 to go',
    ]);
    expect(text({ progress: { airing: true, toWatch: 1 } })).toEqual([
      '1 new · airing',
    ]);
    expect(text({ progress: { airing: true, toWatch: 0 } })).toEqual([
      'Up to date',
    ]);
    expect(text({ progress: null })).toEqual(['Up to date']);
    expect(
      text({
        progress: {
          airing: true,
          toWatch: 3,
          waiting: { count: 10, date: '2026-12-18' },
        },
      }),
    ).toEqual(['All 10 out Fri Dec 18']);
  });

  it('puts a snooze first', () => {
    expect(
      text({
        progress: { airing: false, toWatch: 3 },
        snoozedUntil: Date.UTC(2027, 0, 9, 12),
      }),
    ).toEqual(['Snoozed · back Jan 9', '3 to go']);
  });
});
