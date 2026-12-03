import { describe, expect, it } from 'vitest';

import { returnOutlook } from './returnEstimate';

const returnEstimate = (
  input: Parameters<typeof returnOutlook>[0],
  now: number,
) => returnOutlook(input, now)?.estimate ?? null;

// The day the examples below were worked out on
const NOW = Date.parse('2026-12-02T12:00:00Z');

const HBO = { id: 49, name: 'HBO' };
const NETFLIX = { id: 213, name: 'Netflix' };
const APPLE = { id: 2552, name: 'Apple TV' };
const BBC_ONE = { id: 4, name: 'BBC One' };
const PARAMOUNT = { id: 4330, name: 'Paramount+' };

/** The shows' season premieres as TMDB dates them */
const SHOWS = {
  apprentice: [
    '2005-02-16',
    '2006-02-22',
    '2007-03-28',
    '2008-03-26',
    '2009-03-25',
    '2010-10-06',
    '2011-05-10',
    '2012-03-21',
    '2013-05-07',
    '2014-10-14',
    '2015-10-14',
    '2016-10-06',
    '2017-10-04',
    '2018-10-03',
    '2019-10-02',
    '2022-01-06',
    '2023-01-05',
    '2024-02-01',
    '2025-01-30',
    '2026-01-29',
  ],
  chadPowers: ['2025-09-30', '2026-09-03'],
  deptQ: ['2025-05-29'],
  forAllMankind: [
    '2019-11-01',
    '2021-02-19',
    '2022-06-09',
    '2023-11-09',
    '2026-03-26',
  ],
  fourSeasons: ['2025-05-01', '2026-05-28'],
  fullSwing: ['2023-02-15', '2024-03-06', '2025-02-25', '2026-04-17'],
  gangsOfLondon: ['2020-04-23', '2022-10-20', '2025-03-20'],
  kingOfCollectibles: ['2023-04-28', '2024-06-12', '2025-12-23'],
  landman: ['2024-11-17', '2025-11-16'],
  mobLand: ['2025-03-30', '2026-09-18'],
  nightManager: ['2016-02-21', '2026-01-01'],
  sherwood: ['2022-06-13', '2024-08-25'],
  shrinking: ['2023-01-26', '2024-10-15', '2026-01-27'],
  task: ['2025-09-07'],
  tedLasso: ['2020-08-14', '2021-07-23', '2023-03-14', '2026-08-04'],
  tokyoSwindlers: ['2024-07-25'],
  whiteLotus: ['2021-07-11', '2022-10-30', '2025-02-16'],
  wrexham: [
    '2022-08-24',
    '2023-09-12',
    '2024-05-02',
    '2025-05-15',
    '2026-05-14',
  ],
} as const;

describe('returnOutlook: real shows’ estimates', () => {
  it.each([
    // gaps 16 and 28; Feb 2025 + 16…28, never before next month
    [
      'The White Lotus',
      { network: HBO, premieres: SHOWS.whiteLotus },
      {
        basis: { count: 2, kind: 'gaps', max: 28, min: 16 },
        confidence: 'low',
        late: false,
        window: { from: '2027-01', to: '2027-06' },
      },
    ],
    // January or February since 2022 → January, the year the gaps give
    [
      'The Apprentice',
      { network: BBC_ONE, premieres: SHOWS.apprentice },
      {
        basis: { kind: 'month', months: [1, 2], since: 2022 },
        centre: '2027-01',
        confidence: 'high',
        late: false,
        window: { from: '2027-01', to: '2027-01' },
      },
    ],
    // May three years running, after an August and a September
    [
      'Welcome to Wrexham',
      { network: { id: 88, name: 'FX' }, premieres: SHOWS.wrexham },
      {
        basis: { kind: 'month', months: [5], since: 2024 },
        confidence: 'high',
        window: { from: '2027-05', to: '2027-05' },
      },
    ],
    // three gaps within 3 months (12–14), its last start in April
    [
      'Full Swing',
      { network: NETFLIX, premieres: SHOWS.fullSwing },
      {
        basis: { count: 3, kind: 'gaps', max: 14, min: 12 },
        centre: '2027-05',
        confidence: 'high',
        window: { from: '2027-04', to: '2027-06' },
      },
    ],
    // two gaps within 9 months
    [
      'Shrinking',
      { network: APPLE, premieres: SHOWS.shrinking },
      {
        basis: { count: 2, kind: 'gaps', max: 21, min: 15 },
        confidence: 'medium',
        window: { from: '2027-04', to: '2027-10' },
      },
    ],
    [
      'King of Collectibles',
      { network: NETFLIX, premieres: SHOWS.kingOfCollectibles },
      { confidence: 'medium', window: { from: '2027-02', to: '2027-06' } },
    ],
    // two gaps a month apart are still only two: Medium, not High
    [
      'Gangs of London',
      {
        network: { id: 1063, name: 'Sky Atlantic' },
        premieres: SHOWS.gangsOfLondon,
      },
      { confidence: 'medium', window: { from: '2027-08', to: '2027-09' } },
    ],
    // one gap of 14 or less
    [
      'The Four Seasons',
      { network: NETFLIX, premieres: SHOWS.fourSeasons },
      { confidence: 'medium', window: { from: '2027-06', to: '2027-06' } },
    ],
    [
      'Chad Powers',
      { network: { id: 453, name: 'Hulu' }, premieres: SHOWS.chadPowers },
      { confidence: 'medium', window: { from: '2027-08', to: '2027-08' } },
    ],
    // one gap over 14
    [
      'MobLand',
      { network: PARAMOUNT, premieres: SHOWS.mobLand },
      { confidence: 'low', window: { from: '2028-03', to: '2028-03' } },
    ],
    // the last four gaps (16, 16, 17, 29): within 18, but not within 9
    [
      'For All Mankind',
      { network: APPLE, premieres: SHOWS.forAllMankind },
      {
        basis: { count: 4, kind: 'gaps', max: 29, min: 16 },
        confidence: 'low',
        window: { from: '2027-07', to: '2028-08' },
      },
    ],
    // one season: the network's usual gap ± 6 months, always Low
    [
      'Task',
      { network: HBO, premieres: SHOWS.task },
      {
        basis: { kind: 'network', months: 26, network: 'HBO' },
        confidence: 'low',
        window: { from: '2027-05', to: '2028-05' },
      },
    ],
    [
      'Dept. Q',
      { network: NETFLIX, premieres: SHOWS.deptQ },
      {
        basis: { kind: 'network', months: 22, network: 'Netflix' },
        confidence: 'low',
        window: { from: '2027-01', to: '2027-09' },
      },
    ],
    // the coming season listed with 4+ episodes: one step up
    [
      'Dept. Q, all 9 listed',
      { listedEpisodes: 9, network: NETFLIX, premieres: SHOWS.deptQ },
      { confidence: 'medium', listed: 9 },
    ],
    [
      'Dept. Q, 2 listed',
      { listedEpisodes: 2, network: NETFLIX, premieres: SHOWS.deptQ },
      { confidence: 'low' },
    ],
    [
      'Full Swing, all listed (never above High)',
      { listedEpisodes: 8, network: NETFLIX, premieres: SHOWS.fullSwing },
      { confidence: 'high' },
    ],
    // the whole window passed with no date: no new guess, and Low
    [
      'Landman',
      { listedEpisodes: 10, network: PARAMOUNT, premieres: SHOWS.landman },
      {
        confidence: 'low',
        late: true,
        window: { from: '2026-11', to: '2026-11' },
      },
    ],
    [
      'Sherwood',
      { network: BBC_ONE, premieres: SHOWS.sherwood },
      { late: true, window: { from: '2026-10', to: '2026-10' } },
    ],
    [
      'Tokyo Swindlers',
      { network: NETFLIX, premieres: SHOWS.tokyoSwindlers },
      {
        basis: { kind: 'network', months: 22, network: 'Netflix' },
        late: true,
        window: { from: '2025-11', to: '2026-11' },
      },
    ],
  ] as const)('%s', (_name, input, expected) => {
    expect(returnEstimate(input, NOW)).toMatchObject(expected);
  });

  it('a listed season raises only an estimate that is not late, from 4 episodes', () => {
    const listed = (premieres: ReadonlyArray<string>, listedEpisodes: number) =>
      returnEstimate({ listedEpisodes, network: NETFLIX, premieres }, NOW);
    expect(listed(SHOWS.deptQ, 2)).not.toHaveProperty('listed');
    expect(listed(SHOWS.deptQ, 4)).toHaveProperty('listed', 4);
    expect(listed(SHOWS.landman, 10)).not.toHaveProperty('listed');
  });

  it('due shows sort first: The White Lotus’s own rhythm (a 22-month median) says this month, though its words start next month', () => {
    expect(
      returnEstimate({ network: HBO, premieres: SHOWS.whiteLotus }, NOW)
        ?.centre,
    ).toBe('2026-12');
  });

  it('is late only once the whole window has passed, from the month after its last', () => {
    const apprentice = (now: string) =>
      returnEstimate(
        { network: BBC_ONE, premieres: SHOWS.apprentice },
        Date.parse(now),
      );
    // still January's guess all through January
    for (const day of [
      '2026-12-31T23:00:00Z',
      '2027-01-01T09:00:00Z',
      '2027-01-31T22:00:00Z',
    ]) {
      expect(apprentice(day)).toMatchObject({
        confidence: 'high',
        late: false,
        window: { from: '2027-01', to: '2027-01' },
      });
    }
    expect(apprentice('2027-02-01T09:00:00Z')).toMatchObject({
      confidence: 'low',
      late: true,
    });
    // yearly every December: this month on Dec 2, not late yet
    expect(
      returnEstimate(
        { premieres: ['2023-12-10', '2024-12-12', '2025-12-11'] },
        NOW,
      ),
    ).toMatchObject({
      late: false,
      window: { from: '2026-12', to: '2026-12' },
    });
  });

  it('a pattern month needs yearly premieres: back in March every two years is a gap of 24, not “every March”', () => {
    expect(
      returnEstimate(
        { premieres: ['2020-03-01', '2022-03-01', '2024-03-01'] },
        Date.parse('2025-06-01T00:00:00Z'),
      ),
    ).toMatchObject({
      basis: { count: 2, kind: 'gaps', max: 24, min: 24 },
      confidence: 'medium',
      window: { from: '2026-03', to: '2026-03' },
    });
  });

  it('a drift through the autumn (Sep, Oct, Nov) is no pattern month', () => {
    expect(
      returnEstimate(
        { premieres: ['2023-09-01', '2024-10-01', '2025-11-01'] },
        NOW,
      )?.basis.kind,
    ).toBe('gaps');
  });

  it('seasons that premiered in the same month, or days apart, are one premiere', () => {
    // two parts a fortnight apart: one premiere, the network's gap
    expect(
      returnEstimate(
        { network: HBO, premieres: ['2026-04-25', '2026-05-09'] },
        NOW,
      )?.basis,
    ).toEqual({ kind: 'network', months: 26, network: 'HBO' });
    expect(
      returnEstimate(
        {
          network: HBO,
          premieres: ['2023-01-05', '2023-01-26', '2024-07-10', '2026-01-09'],
        },
        NOW,
      )?.basis,
    ).toEqual({ count: 2, kind: 'gaps', max: 18, min: 18 });
  });
});

describe('returnOutlook: no estimate, and why', () => {
  it.each([
    // gaps more than 18 months apart
    ['Ted Lasso', SHOWS.tedLasso, { max: 41, min: 11 }],
    // a gap over 4 years
    ['The Night Manager', SHOWS.nightManager, { max: 118, min: 118 }],
  ] as const)('%s is too irregular to guess', (_name, premieres, irregular) => {
    expect(returnOutlook({ network: BBC_ONE, premieres }, NOW)).toEqual({
      estimate: null,
      irregular,
    });
  });

  it('one season on a network with no usual gap: none, and no gaps to blame', () => {
    expect(
      returnOutlook(
        {
          network: { id: 999_999, name: 'New Streamer' },
          premieres: ['2025-01-10'],
        },
        NOW,
      ),
    ).toEqual({ estimate: null });
    expect(returnOutlook({ premieres: ['2025-01-10'] }, NOW)).toEqual({
      estimate: null,
    });
  });

  it('no outlook before a season has started; undated and unaired seasons are left out', () => {
    expect(returnOutlook({ network: HBO, premieres: [] }, NOW)).toBeNull();
    expect(
      returnOutlook({ network: HBO, premieres: ['', '2027-03-01'] }, NOW),
    ).toBeNull();
    expect(
      returnEstimate(
        { network: HBO, premieres: [...SHOWS.whiteLotus, '', '2027-03-01'] },
        NOW,
      ),
    ).toEqual(
      returnEstimate({ network: HBO, premieres: SHOWS.whiteLotus }, NOW),
    );
  });

  it('reads TMDB’s ISO dates as its bare days', () => {
    const iso = SHOWS.shrinking.map((day) => `${day}T00:00:00.000Z`);
    expect(returnEstimate({ network: APPLE, premieres: iso }, NOW)).toEqual(
      returnEstimate({ network: APPLE, premieres: SHOWS.shrinking }, NOW),
    );
  });
});
