import { describe, expect, it } from 'vitest';

import {
  HBO,
  live,
  type TestSeries,
  upTo,
  watchedOn,
  weekly,
} from './testMember';

/**
 * The owner's approved page, message for message: three ways to watch one
 * season, and a December with a lot going on.
 */
const STICK: TestSeries = {
  announcedOn: '2026-09-15',
  networks: [{ id: 2552, name: 'Apple TV' }] as TestSeries['networks'],
  seasons: [weekly('2025-06-04', 10), weekly('2026-10-27', 10)],
  title: 'Stick',
};
const SEASON_1 = watchedOn(1, upTo(10), '2025-07-20T20:00:00Z');
const AUTUMN = { from: '2026-09-01T12:00:00Z', to: '2027-01-10T12:00:00Z' };

/** Each episode the evening it comes out, after its message */
const eachWeek = (count: number) =>
  weekly('2026-10-27', count).flatMap((day, index) =>
    watchedOn(2, [index + 1], `${day}T21:00:00Z`),
  );

const titles = (sent: ReturnType<typeof live>) =>
  sent.map(({ body, title }) => `${title} / ${body}`);

describe('one season, three ways to watch it', () => {
  it('says every episode to a member who keeps up: 11 messages', () => {
    const sent = live(
      [{ series: STICK, watched: [...SEASON_1, ...eachWeek(10)] }],
      AUTUMN,
    );
    expect(titles(sent)).toEqual([
      'Stick is back on October 27 / You finished Season 1 in July last year.',
      'Stick is back / Season 2 has started, every Tuesday until December 29.',
      'Stick / S02E02 is out. The next one is on November 10.',
      'Stick / S02E03 is out. The next one is on November 17.',
      'Stick / S02E04 is out. The next one is on November 24.',
      'Stick / S02E05 is out. The next one is on December 1.',
      'Stick / S02E06 is out. The next one is on December 8.',
      'Stick / S02E07 is out. The next one is on December 15.',
      'Stick / S02E08 is out. The next one is on December 22.',
      'Stick / S02E09 is out. The next one is on December 29.',
      'Stick / S02E10 is out, the last of Season 2.',
    ]);
    expect(sent.map(({ hour }) => hour)).toEqual([
      9,
      ...upTo(10).map(() => 18),
    ]);
  });

  it('goes quiet when they fall behind, until all of it is out: 6 messages', () => {
    const sent = live(
      [{ series: STICK, watched: [...SEASON_1, ...eachWeek(3)] }],
      AUTUMN,
    );
    expect(sent.map(({ day }) => day)).toEqual([
      '2026-09-15',
      '2026-10-27',
      '2026-11-03',
      '2026-11-10',
      '2026-11-17',
      '2026-12-29',
    ]);
    expect(titles(sent).at(-1)).toBe(
      'Stick / All of Season 2 is out. You have 7 episodes to go.',
    );
  });

  it('says two things about a season they wait to binge', () => {
    const waitSeason = { at: 0, season: 2, until: null };
    const sent = live(
      [{ prefs: { waitSeason }, series: STICK, watched: SEASON_1 }],
      AUTUMN,
    );
    expect(sent.map(({ day }) => day)).toEqual(['2026-09-15', '2026-12-29']);
  });
});

describe('when an episode is told', () => {
  it('waits for the evening after with a TV channel', () => {
    const sent = live(
      [
        {
          series: { ...STICK, networks: HBO },
          watched: SEASON_1,
        },
      ],
      { from: '2026-10-20T12:00:00Z', to: '2026-10-30T12:00:00Z' },
    );
    expect(sent.map(({ day }) => day)).toEqual(['2026-10-28']);
  });

  it('waits a day where it is still yesterday in California', () => {
    const sent = live([{ series: STICK, watched: SEASON_1 }], {
      from: '2026-10-20T12:00:00Z',
      to: '2026-10-30T12:00:00Z',
      zone: 'Pacific/Auckland',
    });
    expect(sent.map(({ day }) => day)).toEqual(['2026-10-28']);
  });

  it('says nothing about an episode they saw before the evening', () => {
    const sent = live(
      [
        {
          series: STICK,
          watched: [...SEASON_1, ...watchedOn(2, [1], '2026-10-27T10:00:00Z')],
        },
      ],
      { from: '2026-10-20T12:00:00Z', to: '2026-10-30T12:00:00Z' },
    );
    expect(sent).toEqual([]);
  });
});

/** Watched before its evening was over, seen by the sync that night */
const synced = (season: number, episodes: ReadonlyArray<number>, at: string) =>
  watchedOn(season, episodes, at, 'netflix-sync');

describe('a December', () => {
  const FROM = '2026-12-01T12:00:00Z';
  const past = weekly('2024-01-05', 4);
  const over = (id: number, title: string, seasons = [past]): TestSeries => ({
    ended: true,
    id,
    seasons,
    title,
  });

  it('tells two finished on one day in one message, the series that is over first', () => {
    const sent = live(
      [
        {
          series: { id: 1, seasons: [past, past], title: 'The Night Manager' },
          watched: synced(2, upTo(4), '2026-12-12T22:00:00Z').concat(
            synced(1, upTo(4), '2026-12-05T22:00:00Z'),
          ),
        },
        {
          series: over(2, 'The Bear'),
          watched: [
            ...synced(1, [1, 2, 3], '2026-12-08T22:00:00Z'),
            ...synced(1, [4], '2026-12-12T23:00:00Z'),
          ],
        },
      ],
      { from: FROM, to: '2026-12-31T12:00:00Z' },
    );
    expect(sent.map(({ day, hour }) => [day, hour])).toEqual([
      ['2026-12-13', 9],
    ]);
    expect(titles(sent)).toEqual([
      'You finished The Bear / 4 episodes in 4 days. You also finished Season 2 of The Night Manager.',
    ]);
  });

  it('tells a season out at once, and a complete one with a new series behind it', () => {
    const binge = Array.from({ length: 5 }, () => '2026-12-16');
    const behind = weekly('2026-11-27', 4);
    const sent = live(
      [
        {
          series: { id: 1, seasons: [past, binge], title: 'Reacher' },
          watched: watchedOn(1, upTo(4), '2025-01-01'),
        },
        {
          series: { id: 2, seasons: [past, behind], title: 'Tulsa King' },
          watched: [
            ...watchedOn(1, upTo(4), '2025-01-01'),
            ...watchedOn(2, [1], '2026-11-28'),
          ],
        },
        {
          series: {
            id: 3,
            seasons: [weekly('2026-12-18', 6)],
            title: 'Nocturne',
          },
        },
      ],
      { from: '2026-12-12T12:00:00Z', to: '2026-12-19T12:00:00Z' },
    );
    expect(sent.map(({ day }) => day)).toEqual(['2026-12-16', '2026-12-18']);
    expect(titles(sent)).toEqual([
      'Reacher is back / All 5 episodes of Season 2 are out.',
      'Tulsa King / All of Season 2 is out. You have 3 episodes to go. Also out: Season 1 of Nocturne.',
    ]);
  });

  it('says how a series on the Watchlist starts', () => {
    const nocturne = {
      id: 3,
      seasons: [weekly('2026-12-18', 6)],
      title: 'Nocturne',
    };
    expect(
      titles(
        live([{ series: nocturne }], {
          from: '2026-12-12T12:00:00Z',
          to: '2026-12-31T12:00:00Z',
        }),
      ),
    ).toEqual([
      'Nocturne has started / The first episode is out, then every Friday until January 22.',
    ]);
  });
});

describe('two about series never on one day', () => {
  // Finished overnight, on the day another one is out
  const finished = {
    series: {
      ended: true,
      id: 1,
      seasons: [weekly('2024-01-05', 3)],
      title: 'Dark',
    },
    watched: synced(1, upTo(3), '2026-12-10T22:00:00Z'),
  };
  const episodeOn = (days: ReadonlyArray<string>) => ({
    series: { id: 2, seasons: [days], title: 'The Boys' },
    watched: days
      .slice(0, -1)
      .flatMap((day, index) => watchedOn(1, [index + 1], `${day}T21:00:00Z`)),
  });
  const WHEN = { from: '2026-12-09T12:00:00Z', to: '2026-12-16T12:00:00Z' };

  it('moves the morning one to the next morning', () => {
    const sent = live([finished, episodeOn(['2026-12-11'])], WHEN);
    expect(sent.map(({ day, hour, title }) => [day, hour, title])).toEqual([
      ['2026-12-11', 18, 'The Boys has started'],
      ['2026-12-12', 9, 'You finished Dark'],
    ]);
  });

  it('puts it behind the evening one when that day has one too', () => {
    const sent = live(
      [
        finished,
        episodeOn(['2026-12-11']),
        { series: { id: 3, seasons: [['2026-12-12', '']], title: 'Stick' } },
      ],
      WHEN,
    );
    expect(sent.map(({ day, hour }) => [day, hour])).toEqual([
      ['2026-12-11', 18],
      ['2026-12-12', 18],
    ]);
    expect(sent.at(-1)?.body).toMatch(/You also finished Dark\.$/);
  });
});

describe('a series they finished', () => {
  const series: TestSeries = {
    ended: true,
    seasons: [weekly('2024-01-05', 3)],
    title: 'Dark',
  };
  const WHEN = { from: '2026-12-09T12:00:00Z', to: '2026-12-16T12:00:00Z' };

  it('is not told to a member who marked it themselves', () => {
    const watched = watchedOn(1, upTo(3), '2026-12-10T22:00:00Z');
    expect(live([{ series, watched }], WHEN)).toEqual([]);
  });

  it('is not told when they watched it before they connected the service', () => {
    const watched = synced(1, upTo(3), '2026-12-10T22:00:00Z');
    const linkedAt = new Map([
      ['netflix-sync' as const, Date.parse('2026-12-11T08:00:00Z')],
    ]);
    expect(live([{ series, watched }], { ...WHEN, linkedAt })).toEqual([]);
  });

  it('says we tell them when the next season has a date', () => {
    const sent = live(
      [
        {
          series: { ...series, ended: false },
          watched: synced(1, upTo(3), '2026-12-10T22:00:00Z'),
        },
      ],
      WHEN,
    );
    expect(titles(sent)).toEqual([
      'You finished Season 1 of Dark / 3 episodes in a day. We’ll tell you when Season 2 has a date.',
    ]);
  });
});

describe('a sync that stopped', () => {
  const stopped =
    (from: string, until: string, reason = 'signed-out' as const) =>
    (now: number) => {
      const isOff = now >= Date.parse(from) && now < Date.parse(until);
      return [
        {
          lastSyncedAt: isOff ? Date.parse(from) : now,
          service: 'netflix' as const,
          stopped: isOff ? reason : null,
        },
      ];
    };

  it('is told that morning, after 3 days and after 2 weeks, then no more', () => {
    const sent = live([], {
      from: '2026-12-01T12:00:00Z',
      syncs: stopped('2026-12-03T03:00:00Z', '2027-02-01T00:00:00Z'),
      to: '2027-01-31T12:00:00Z',
    });
    expect(sent.map(({ day, title }) => [day, title])).toEqual([
      ['2026-12-03', 'Netflix signed you out'],
      ['2026-12-06', '3 days without Netflix'],
      ['2026-12-17', 'Netflix is still off'],
    ]);
  });

  it('starts over when it stops again later', () => {
    const first = stopped('2026-12-03T03:00:00Z', '2026-12-04T20:00:00Z');
    const second = stopped('2026-12-20T03:00:00Z', '2026-12-22T00:00:00Z');
    const sent = live([], {
      from: '2026-12-01T12:00:00Z',
      syncs: (now) =>
        now < Date.parse('2026-12-10') ? first(now) : second(now),
      to: '2026-12-31T12:00:00Z',
    });
    expect(sent.map(({ day, title }) => [day, title])).toEqual([
      ['2026-12-03', 'Netflix signed you out'],
      ['2026-12-20', 'Netflix signed you out'],
    ]);
  });
});
