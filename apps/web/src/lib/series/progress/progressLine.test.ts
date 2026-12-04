import { describe, expect, it } from 'vitest';

import {
  NARUTO,
  NARUTO_RUNTIMES,
  ONE_SEASON_RUNTIMES,
  oneSeason,
} from './fixtures';
import {
  countsText,
  type ProgressLine,
  progressLine,
  sizeLine,
  unseeded,
} from './progressLine';

const record = { runtime: 30, watchedAt: 1 };

/** The line as read: the same words on a phone and on desktop */
const textOf = (line: ProgressLine) =>
  [line.percent, ...line.parts.map((part) => part.text)].join(' · ');

const sizeText = (...args: Parameters<typeof sizeLine>) =>
  sizeLine(...args).join(' · ');

/** TMDB's next episode, one in the middle of a season */
const midSeason = (airDate: string) => ({
  airDate,
  episodeNumber: 99,
  seasonNumber: 1,
});

describe('progressLine', () => {
  const seasons = [
    { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
    { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 2 },
    { airedEpisodeCount: 1, episodeCount: 1, seasonNumber: 0 },
  ];
  const runtimes = { 1: [28, 32], 2: [60, 45] };
  const ended = { next: null, runtimes };

  it('ended: percent of the show, count and the time left of the unwatched', () => {
    const line = progressLine(
      {
        seasons,
        skipped: [],
        watched: { S01E01: record, S01E02: record, S02E01: record },
      },
      ended,
    );
    expect(textOf(line)).toBe('75% · 3 of 4 watched · 45m left');
    expect(line.label).toBe('75% watched: 3 of 4, 1 to go, 45 minutes left');
    expect(line).toMatchObject({
      aired: 100,
      airing: false,
      plain: true,
      watched: 75,
    });
  });

  it('a watched special moves neither the count nor the time left', () => {
    const line = progressLine(
      { seasons, skipped: [], watched: { S00E01: record } },
      { next: null, runtimes: { ...runtimes, 0: [50] } },
    );
    expect(textOf(line)).toBe('0% · 0 of 4 watched · 2h 45m left');
  });

  it('airing: a soft run to the aired share, "N to watch · next …"', () => {
    const airing = [
      { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
      { airedEpisodeCount: 1, episodeCount: 4, seasonNumber: 2 },
    ];
    const line = progressLine(
      { seasons: airing, skipped: [], watched: { S01E01: record } },
      { next: midSeason('2026-11-13'), runtimes },
    );
    expect(line).toMatchObject({ aired: 50, airing: true });
    expect(line.watched).toBeCloseTo(100 / 6);
    expect(textOf(line)).toBe(
      '16% · 1 of 6 watched · 2 to watch · next Fri Nov 13',
    );
    expect(line.label).toBe(
      '16% watched: 1 of 6, 2 to watch, next episode Friday November 13',
    );
  });

  it('never says "0 to watch" while airing: only the next air date', () => {
    const line = progressLine(oneSeason({ aired: 8, total: 10 }, 'wwwwwwww'), {
      next: midSeason('2026-11-13'),
      runtimes: ONE_SEASON_RUNTIMES,
    });
    expect(textOf(line)).toBe('80% · 8 of 10 watched · next Fri Nov 13');
  });

  it('an announced episode without a date is not airing: no tick, a full bar', () => {
    const line = progressLine(oneSeason({ aired: 8, total: 10 }, 'wwwww'), {
      next: null,
      runtimes: ONE_SEASON_RUNTIMES,
    });
    expect(line).toMatchObject({ aired: 100, airing: false });
    expect(textOf(line)).toBe('50% · 5 of 10 watched · 1h 30m left');
  });

  it('complete: no time left', () => {
    const line = progressLine(
      oneSeason({ aired: 10, total: 10 }, 'wwwwwwwwww'),
      { next: null, runtimes: ONE_SEASON_RUNTIMES },
    );
    expect(textOf(line)).toBe('100% · 10 of 10 watched');
    expect(line.label).toBe('100% watched: 10 of 10');
  });

  it('counts against the larger of the announced and the aired episodes', () => {
    const line = progressLine(
      oneSeason({ aired: 12, total: 10 }, 'wwwwwwwwwwww'),
      { next: null, runtimes: {} },
    );
    expect(textOf(line)).toBe('100% · 12 of 12 watched');
  });

  it('counts an unknown runtime as its season’s mean (Up next’s rule)', () => {
    const line = progressLine(
      { seasons, skipped: [], watched: { S01E01: record, S01E02: record } },
      { next: null, runtimes: { 1: [28, 32], 2: [60, 0] } },
    );
    expect(textOf(line)).toBe('50% · 2 of 4 watched · 2h left');
  });

  it('says no time while a season left has no runtime at all', () => {
    const line = progressLine(
      { seasons, skipped: [], watched: { S01E01: record } },
      { next: null, runtimes: { 1: [28, 32], 2: [0, 0] } },
    );
    expect(textOf(line)).toBe('25% · 1 of 4 watched');
  });

  it('leaves the time out until the runtimes are known', () => {
    const line = progressLine(oneSeason({ aired: 10, total: 10 }, 'www'), {
      next: null,
      runtimes: {},
    });
    expect(textOf(line)).toBe('30% · 3 of 10 watched');
  });
});

describe('Dept. Q: S1 watched, S2 a placeholder (renewed, one undated TBA)', () => {
  const nine = Object.fromEntries(
    Array.from({ length: 9 }, (_, index) => [`S01E0${index + 1}`, record]),
  );
  const seasons = [
    { airedEpisodeCount: 9, episodeCount: 9, seasonNumber: 1 },
    {
      airedEpisodeCount: 0,
      episodeCount: 1,
      placeholder: true as const,
      seasonNumber: 2,
    },
  ];

  it('is complete: the placeholder episode is no episode to watch', () => {
    const line = progressLine(
      { seasons, skipped: [], watched: nine },
      { next: null, runtimes: {} },
    );
    expect(textOf(line)).toBe('100% · 9 of 9 watched');
    expect(line.runs).toEqual([{ count: 9, state: 'watched' }]);
  });

  it('a dated S2 still to start adds nothing to the bar: no tick, nothing not aired', () => {
    const dated = [seasons[0]!, { ...seasons[1]!, placeholder: undefined }];
    const line = progressLine(
      { seasons: dated, skipped: [], watched: nine },
      {
        next: { airDate: '2027-03-01', episodeNumber: 1, seasonNumber: 2 },
        runtimes: {},
      },
    );
    expect(line.runs).toEqual([{ count: 9, state: 'watched' }]);
    expect(line).toMatchObject({ aired: 100, airing: false });
    expect(textOf(line)).toBe('100% · 9 of 9 watched · S02 Mon Mar 1');
  });

  it('the history sheet before the store has the show counts 9', () => {
    expect(countsText(unseeded(seasons))).toBe('0 of 9 watched');
  });

  it('signed out, a show whose only season is a placeholder has no size', () => {
    expect(
      sizeText(
        { seasons: [{ ...seasons[1]!, seasonNumber: 1 }] },
        { next: null, runtimes: {} },
      ),
    ).toBe('');
  });
});

describe('The Rookie: 8 seasons out (144), S9E01 dated Wed Jan 6, 2027', () => {
  const seasons = [
    ...Array.from({ length: 8 }, (_, index) => ({
      airedEpisodeCount: 18,
      episodeCount: 18,
      seasonNumber: index + 1,
    })),
    { airedEpisodeCount: 0, episodeCount: 1, seasonNumber: 9 },
  ];
  const runtimes = Object.fromEntries(
    seasons.map((season) => [
      season.seasonNumber,
      Array.from({ length: season.episodeCount }, () => 43),
    ]),
  );
  const options = {
    next: { airDate: '2027-01-06', episodeNumber: 1, seasonNumber: 9 },
    runtimes,
  };
  const watchedUpTo = (count: number) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `S0${Math.floor(index / 18) + 1}E${String((index % 18) + 1).padStart(2, '0')}`,
        record,
      ]),
    );

  it('nothing watched: the 144 out, and the premiere in place of "next"', () => {
    const line = progressLine({ seasons, skipped: [], watched: {} }, options);
    expect(textOf(line)).toBe('0% · 0 of 144 watched · S09 Wed Jan 6');
    expect(line.label).toBe(
      '0% watched: 0 of 144, Season 9 premieres Wednesday January 6',
    );
    expect(line).toMatchObject({ aired: 100, airing: false });
    expect(line.runs).toEqual([{ count: 144, state: 'open' }]);
  });

  it('half way: what is left to watch, then the premiere', () => {
    const line = progressLine(
      { seasons, skipped: [], watched: watchedUpTo(72) },
      options,
    );
    expect(textOf(line)).toBe(
      '50% · 72 of 144 watched · 72 to watch · S09 Wed Jan 6',
    );
    expect(line.label).toBe(
      '50% watched: 72 of 144, 72 to watch, Season 9 premieres Wednesday January 6',
    );
  });

  it('caught up: complete, and the premiere', () => {
    const line = progressLine(
      { seasons, skipped: [], watched: watchedUpTo(144) },
      options,
    );
    expect(textOf(line)).toBe('100% · 144 of 144 watched · S09 Wed Jan 6');
    expect(line.runs).toEqual([{ count: 144, state: 'watched' }]);
  });

  it('stopped: where it stopped takes the premiere’s place', () => {
    const line = progressLine(
      { seasons, skipped: [], watched: watchedUpTo(72) },
      { ...options, stopped: { at: Date.UTC(2026, 11, 3), code: 'S04E18' } },
    );
    expect(textOf(line)).toBe(
      '50% · 72 of 144 watched · Stopped at S04E18 · Dec 2026',
    );
  });

  it('the history sheet before the store has the show counts 144', () => {
    expect(countsText(unseeded(seasons))).toBe('0 of 144 watched');
  });

  it('S9 on air: it counts in full, and the next episode is "next" again', () => {
    const airing = [
      ...seasons.slice(0, 8),
      { airedEpisodeCount: 1, episodeCount: 18, seasonNumber: 9 },
    ];
    const line = progressLine(
      { seasons: airing, skipped: [], watched: watchedUpTo(144) },
      {
        next: { airDate: '2027-01-13', episodeNumber: 2, seasonNumber: 9 },
        runtimes,
      },
    );
    expect(textOf(line)).toBe(
      '88% · 144 of 162 watched · 1 to watch · next Wed Jan 13',
    );
    expect(line).toMatchObject({ airing: true });
    expect(line.aired).toBeCloseTo((145 / 162) * 100);
  });
});

describe('a season started by its date, none counted as aired', () => {
  it('counts in the total, as a season with an episode aired does', () => {
    const seasons = [
      { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 1 },
      {
        airedEpisodeCount: 0,
        episodeCount: 10,
        seasonNumber: 2,
        started: true as const,
      },
    ];
    expect(countsText(unseeded(seasons))).toBe('0 of 18 watched');
  });
});

describe('"N to watch" only once something is watched or skipped', () => {
  it('airing, nothing marked: the count and the next air day', () => {
    const line = progressLine(oneSeason({ aired: 4, total: 10 }, ''), {
      next: midSeason('2026-11-13'),
      runtimes: ONE_SEASON_RUNTIMES,
    });
    expect(textOf(line)).toBe('0% · 0 of 10 watched · next Fri Nov 13');
    expect(line.label).toBe(
      '0% watched: 0 of 10, next episode Friday November 13',
    );
  });

  it('one skipped: it says what is left', () => {
    const line = progressLine(oneSeason({ aired: 4, total: 10 }, 's'), {
      next: midSeason('2026-11-13'),
      runtimes: ONE_SEASON_RUNTIMES,
    });
    expect(textOf(line)).toBe(
      '10% · 0 watched · 1 skipped · 3 to watch · next Fri Nov 13',
    );
  });

  it('ended, nothing marked: the time left, and no "to go" in the label', () => {
    const line = progressLine(oneSeason({ aired: 10, total: 10 }, ''), {
      next: null,
      runtimes: { 1: Array.from({ length: 10 }, () => 30) },
    });
    expect(textOf(line)).toBe('0% · 0 of 10 watched · 5h left');
    expect(line.label).toBe('0% watched: 0 of 10, 5 hours left');
  });
});

describe('a show before its premiere', () => {
  it('counts its announced episodes as not aired and names the premiere', () => {
    const line = progressLine(
      {
        seasons: [{ airedEpisodeCount: 0, episodeCount: 8, seasonNumber: 1 }],
        skipped: [],
        watched: {},
      },
      {
        next: { airDate: '2026-11-13', episodeNumber: 1, seasonNumber: 1 },
        runtimes: {},
      },
    );
    expect(textOf(line)).toBe('0% · 0 of 8 watched · S01 Fri Nov 13');
    expect(line).toMatchObject({ aired: 0, airing: true });
    expect(line.runs).toEqual([{ count: 8, state: 'unaired' }]);
  });
});

describe('time left from 10 hours up: whole hours', () => {
  const left = (minutes: number) =>
    progressLine(oneSeason({ aired: 1, total: 1 }, ''), {
      next: null,
      runtimes: { 1: [minutes] },
    });

  it('rounds to the hour: "124h left", spoken "124 hours left"', () => {
    const line = left(123 * 60 + 46);
    expect(line.parts.at(-1)?.text).toBe('124h left');
    expect(line.label).toMatch(/124 hours left$/);
  });

  it('under 10 hours keeps the minutes: "8h 46m left"', () => {
    expect(left(8 * 60 + 46).parts.at(-1)?.text).toBe('8h 46m left');
    expect(left(9 * 60 + 59).parts.at(-1)?.text).toBe('9h 59m left');
    expect(left(10 * 60).parts.at(-1)?.text).toBe('10h left');
  });
});

describe("10 episodes watched in order (today's line, today's bar)", () => {
  const line = progressLine(oneSeason({ aired: 10, total: 10 }, 'wwwwww'), {
    next: null,
    runtimes: { 1: Array.from({ length: 10 }, () => 30) },
  });

  it('reads as it always has and draws the single fill', () => {
    expect(textOf(line)).toBe('60% · 6 of 10 watched · 2h left');
    expect(line.parts.every((part) => !part.icon)).toBe(true);
    expect(line.label).toBe('60% watched: 6 of 10, 4 to go, 2 hours left');
    expect(line).toMatchObject({ plain: true, watched: 60 });
  });
});

describe('one missed episode', () => {
  const line = progressLine(oneSeason({ aired: 10, total: 10 }, 'www-www'), {
    next: null,
    runtimes: { 1: Array.from({ length: 10 }, () => 30) },
  });

  it("a map with the gap in it; the words are today's, no Next up", () => {
    expect(line.plain).toBe(false);
    expect(textOf(line)).toBe('60% · 6 of 10 watched · 2h left');
    expect(line.label).toBe('60% watched: 6 of 10, 4 to go, 2 hours left');
  });
});

describe('Naruto Shippuden: 312 watched, 68 skipped', () => {
  const line = progressLine(NARUTO, {
    next: null,
    runtimes: NARUTO_RUNTIMES,
  });

  // its runs: progressMap.test.ts
  it('skipped counts toward done; time left counts the open episodes only; a map with icons', () => {
    expect(textOf(line)).toBe('76% · 312 watched · 68 skipped · 46h left');
    expect(line.label).toBe(
      '76% done: 312 watched, 68 skipped, 120 to go, 46 hours left',
    );
    expect(line.parts.map((part) => part.icon)).toEqual([true, true, true]);
    expect(line.plain).toBe(false);
  });
});

describe('airing with skips: 24 episodes, 18 aired', () => {
  const line = progressLine(
    oneSeason({ aired: 18, total: 24 }, 'wwwwwwwwwwwwss'),
    { next: midSeason('2026-11-20'), runtimes: ONE_SEASON_RUNTIMES },
  );

  it('says every fact but the time left, with a tick where airing stops', () => {
    expect(textOf(line)).toBe(
      '58% · 12 watched · 2 skipped · 4 to watch · next Fri Nov 20',
    );
    expect(line.label).toBe(
      '58% done: 12 watched, 2 skipped, 4 to watch, next episode Friday November 20',
    );
    expect(line).toMatchObject({ aired: 75, airing: true });
  });
});

describe('a gap before the fill while airing', () => {
  it('says only the next air date, never which episode is Next up', () => {
    const line = progressLine(oneSeason({ aired: 6, total: 10 }, 'w-sw'), {
      next: midSeason('2026-11-20'),
      runtimes: ONE_SEASON_RUNTIMES,
    });
    expect(line).not.toHaveProperty('dot');
    expect(line.label).toBe(
      '30% done: 2 watched, 1 skipped, 3 to watch, next episode Friday November 20',
    );
  });
});

describe('sizeLine (signed out)', () => {
  const runtimes = { 1: [28, 32], 2: [60, 45] };
  const options = { next: null, runtimes };

  it('the aired regular episodes and their runtime, no specials', () => {
    const seasons = [
      { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
      { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 2 },
      { airedEpisodeCount: 1, episodeCount: 1, seasonNumber: 0 },
    ];
    expect(sizeText({ seasons }, options)).toBe('4 episodes · 2h 45m in all');
  });

  it('only the count when no runtime is known; one episode', () => {
    const seasons = [
      { airedEpisodeCount: 1, episodeCount: 3, seasonNumber: 1 },
    ];
    expect(sizeText({ seasons }, { next: null, runtimes: {} })).toBe(
      '1 episode',
    );
  });

  it('nothing aired yet: every episode, and the premiere', () => {
    const seasons = [
      { airedEpisodeCount: 0, episodeCount: 8, seasonNumber: 1 },
    ];
    const premiere = {
      airDate: '2026-11-13',
      episodeNumber: 1,
      seasonNumber: 1,
    };
    expect(sizeText({ seasons }, { next: premiere, runtimes })).toBe(
      '8 episodes · S01 Fri Nov 13',
    );
    expect(sizeText({ seasons }, options)).toBe('8 episodes');
  });
});

describe('a show TMDB numbers on across seasons', () => {
  // S1 is E1–E2, S2 E3–E4; runtimes stay indexed by episode number − 1
  const seasons = [
    { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
    {
      airedEpisodeCount: 2,
      episodeCount: 2,
      firstEpisodeNumber: 3,
      seasonNumber: 2,
    },
  ];
  const runtimes = { 1: [28, 32], 2: [0, 0, 60, 45] };

  it('counts the real episodes and times what is left by them', () => {
    const line = progressLine(
      { seasons, skipped: [], watched: { S01E01: record, S02E03: record } },
      { next: null, runtimes },
    );
    expect(textOf(line)).toBe('50% · 2 of 4 watched · 1h 17m left');
  });

  it('signed out, sizes the show by its real episodes', () => {
    expect(sizeText({ seasons }, { next: null, runtimes })).toBe(
      '4 episodes · 2h 45m in all',
    );
  });
});

describe("countsText (the history sheet's show row)", () => {
  const seasons = [
    { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
    { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 2 },
  ];

  it('no skips: "N of M watched", as the line', () => {
    expect(
      countsText({
        seasons,
        skipped: [],
        watched: { S01E01: record, S01E02: record },
      }),
    ).toBe('2 of 4 watched');
  });

  it('with skips: the line\'s "N watched · N skipped"', () => {
    expect(
      countsText({
        seasons,
        skipped: ['S01E02'],
        watched: { S01E01: record },
      }),
    ).toBe('1 watched · 1 skipped');
  });

  it('before the store has the show: nothing of every announced episode', () => {
    expect(countsText(unseeded(seasons))).toBe('0 of 4 watched');
  });
});

describe('the binge day in the line (Wait for the full season)', () => {
  const airing = [
    { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
    { airedEpisodeCount: 1, episodeCount: 10, seasonNumber: 2 },
  ];
  const runtimes = { 1: [28, 32] };
  const binge = { count: 10, date: '2026-12-18', season: 2 };
  const marks = { seasons: airing, skipped: [], watched: { S01E01: record } };
  const options = { binge, next: midSeason('2026-12-04'), runtimes };

  it('for everyone: "all 10 out Fri Dec 18" ends the airing line', () => {
    const line = progressLine(marks, options);
    expect(textOf(line)).toBe(
      '8% · 1 of 12 watched · 2 to watch · next Fri Dec 4 · all 10 out Fri Dec 18',
    );
    expect(line.label).toBe(
      '8% watched: 1 of 12, 2 to watch, next episode Friday December 4, all 10 out Friday December 18',
    );
  });

  it('while waiting: the quiet "Waiting for all 10 · Fri Dec 18" in place of the drip', () => {
    const waiting = { at: 1, season: 2, until: '2026-12-18' };
    const line = progressLine(marks, { ...options, waiting });
    expect(textOf(line)).toBe(
      '8% · 1 of 12 watched · Waiting for all 10 · Fri Dec 18',
    );
    expect(line.parts.at(-1)).toMatchObject({
      kind: 'waiting',
      // a phone drops the weekday
      short: 'Waiting for all 10 · Dec 18',
    });
    expect(progressLine(marks, options).parts.at(-1)?.short).toBe(
      'all 10 out Dec 18',
    );
    expect(line.label).toBe(
      '8% watched: 1 of 12, waiting for all 10, Friday December 18',
    );
  });

  it('no date yet: nothing for everyone, "Waiting for all 10" while waiting', () => {
    const undated = { ...options, binge: { ...binge, date: null } };
    expect(textOf(progressLine(marks, undated))).toBe(
      '8% · 1 of 12 watched · 2 to watch · next Fri Dec 4',
    );
    const waiting = { at: 1, season: 2, until: null };
    expect(textOf(progressLine(marks, { ...undated, waiting }))).toBe(
      '8% · 1 of 12 watched · Waiting for all 10',
    );
  });

  it('stopped: "Stopped at S01E01 · Dec 2026" in the tail’s place, a phone drops the month', () => {
    const stopped = { at: Date.UTC(2026, 11, 3), code: 'S01E01' };
    const waiting = { at: 1, season: 2, until: '2026-12-18' };
    const line = progressLine(marks, { ...options, stopped, waiting });
    expect(textOf(line)).toBe(
      '8% · 1 of 12 watched · Stopped at S01E01 · Dec 2026',
    );
    expect(line.parts.at(-1)).toMatchObject({
      icon: true,
      kind: 'stopped',
      short: 'Stopped at S01E01',
    });
    expect(line.label).toBe(
      '8% watched: 1 of 12, stopped at S01E01, December 2026',
    );
  });

  it('signed out, the size line adds the season’s all-out day', () => {
    expect(sizeText({ seasons: airing }, options)).toBe(
      '3 episodes · Season 2 all out Fri Dec 18',
    );
  });
});
