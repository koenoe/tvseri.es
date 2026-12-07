import { describe, expect, it } from 'vitest';

import { ladderRowCount, landingLabel, planBinge } from './bingePlan';

// The board's tonight: Thu 3 Dec 2026
const TONIGHT = '2026-12-03';

/** The Office as the board draws it: 9 seasons, 186 episodes */
const THE_OFFICE = [6, 22, 23, 17, 22, 24, 24, 24, 24];

/** Grey's Anatomy as the board draws it: 23 seasons, 467 aired episodes */
const GREYS = [
  9, 27, 24, 16, 24, 24, 22, 24, 24, 21, 25, 24, 24, 24, 24, 21, 17, 20, 20, 10,
  18, 18, 7,
];

const plan = (overrides: Partial<Parameters<typeof planBinge>[0]> = {}) =>
  planBinge({
    mode: 'every',
    perNight: 2,
    seasons: THE_OFFICE,
    today: TONIGHT,
    ...overrides,
  });

describe('planBinge: The Office at 4 a night, weekends', () => {
  const office = plan({ mode: 'weekends', perNight: 4 });

  it('counts 47 nights, done Sat May 15, 2027', () => {
    expect(office.nights).toBe(47);
    expect(office.finish).toBe('Sat May 15, 2027');
  });

  it('gives each season its finish date', () => {
    expect(office.rows.map((row) => [row.label, row.date])).toEqual([
      ['S1', 'Dec 6'],
      ['S2', 'Dec 26'],
      ['S3', 'Jan 16'],
      ['S4', 'Jan 30'],
      ['S5', 'Feb 20'],
      ['S6', 'Mar 13'],
      ['S7', 'Apr 3'],
      ['S8', 'Apr 24'],
      ['S9', 'May 15'],
    ]);
  });
});

describe('planBinge: every pace and night pattern', () => {
  // [per night, nights, nights count, done, S1 done, S5 done]
  const TABLE = [
    [1, 'every', 186, 'Sun Jun 6, 2027', 'Dec 8', 'Mar 2'],
    [1, 'weeknights', 186, 'Thu Aug 19, 2027', 'Dec 10', 'Apr 7'],
    [1, 'weekends', 186, 'Sun Sep 10, 2028', 'Dec 20', 'Oct 10'],
    [2, 'every', 93, 'Fri Mar 5, 2027', 'Dec 5', 'Jan 16'],
    [2, 'weeknights', 93, 'Mon Apr 12, 2027', 'Dec 7', 'Feb 3'],
    [2, 'weekends', 93, 'Sat Oct 23, 2027', 'Dec 12', 'May 8'],
    [3, 'every', 62, 'Tue Feb 2, 2027', 'Dec 4', 'Jan 1'],
    [3, 'weeknights', 62, 'Fri Feb 26, 2027', 'Dec 4', 'Jan 13'],
    [3, 'weekends', 62, 'Sun Jul 4, 2027', 'Dec 6', 'Mar 14'],
    [4, 'every', 47, 'Mon Jan 18, 2027', 'Dec 4', 'Dec 25'],
    [4, 'weeknights', 47, 'Fri Feb 5, 2027', 'Dec 4', 'Jan 4'],
    [4, 'weekends', 47, 'Sat May 15, 2027', 'Dec 6', 'Feb 20'],
  ] as const;

  it.each(TABLE)(
    '%i a night, %s: %i nights, done %s',
    (perNight, mode, nights, finish, s1, s5) => {
      const result = plan({ mode, perNight });
      expect(result.nights).toBe(nights);
      expect(result.finish).toBe(finish);
      expect(result.rows[0]?.date).toBe(s1);
      expect(result.rows[4]?.date).toBe(s5);
    },
  );
});

describe('planBinge: tonight', () => {
  // Wed 11 Nov 2026
  const DARK = [10, 8, 8];

  it('counts tonight when it is a viewing night', () => {
    const result = plan({ seasons: DARK, today: '2026-11-11' });
    expect(result.nights).toBe(13);
    expect(result.finish).toBe('Mon Nov 23');
    expect(result.rows[0]?.from).toBe(0);
  });

  it('starts on the next viewing night when tonight is a night off', () => {
    const result = plan({
      mode: 'weekends',
      seasons: DARK,
      today: '2026-11-11',
    });
    expect(result.finish).toBe('Sat Dec 26');
    // Sat 14 is three days from tonight, of 46 days to the last night
    expect(result.rows[0]?.from).toBeCloseTo(3 / 46);
  });

  it('a Saturday counts itself on weekends', () => {
    const result = plan({
      mode: 'weekends',
      seasons: DARK,
      today: '2026-11-14',
    });
    expect(result.rows.map((row) => row.date)).toEqual([
      'Nov 28',
      'Dec 12',
      'Dec 26',
    ]);
    expect(result.rows[0]?.from).toBe(0);
  });

  it('runs a short last night', () => {
    const result = plan({ perNight: 4, seasons: [5] });
    expect(result.nights).toBe(2);
    expect(result.finish).toBe('Fri Dec 4');
  });

  it('finishes tonight when one night is enough', () => {
    const result = plan({ perNight: 4, seasons: [3] });
    expect(result.nights).toBe(1);
    expect(result.finish).toBe('Thu Dec 3');
    expect(result.rows).toMatchObject([{ from: 0, to: 1 }]);
  });
});

describe('planBinge: the ladder', () => {
  const office = plan({ mode: 'weekends', perNight: 4 });

  it('draws each season from its first night to its last on one axis from tonight', () => {
    // 164 days, Thu Dec 3 to Sat May 15; S1 runs Sat Dec 5 and Sun Dec 6
    expect(office.rows[0]?.from).toBeCloseTo(2 / 164);
    expect(office.rows[0]?.to).toBeCloseTo(4 / 164);
    // S2 starts the night S1 ends
    expect(office.rows[1]?.from).toBeCloseTo(3 / 164);
    expect(office.rows[1]?.to).toBeCloseTo(24 / 164);
    expect(office.rows[8]?.from).toBeCloseTo(142 / 164);
    expect(office.rows[8]?.to).toBe(1);
  });

  it('marks the last row only', () => {
    expect(office.rows.map((row) => row.last)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  it('reads each row out as a sentence', () => {
    expect(office.rows[0]?.text).toBe('Season 1 done December 6, 2026');
    expect(office.rows[2]?.text).toBe('Season 3 done January 16, 2027');
  });
});

describe('planBinge: long shows', () => {
  const greys = plan({ perNight: 1, seasons: GREYS });

  it('plans Grey’s Anatomy at 1 a night in 467 nights, done Mon Mar 13, 2028', () => {
    expect(greys.nights).toBe(467);
    expect(greys.finish).toBe('Mon Mar 13, 2028');
    expect(greys.fromTonight).toBe('1 year 3 months from tonight');
  });

  it('keeps S1 alone, then seasons in fives, the last group ending on the finale', () => {
    expect(greys.grouped).toBe(true);
    expect(greys.rows.map((row) => [row.label, row.date])).toEqual([
      ['S1', 'Dec 11'],
      ['S2–5', 'Mar ’27'],
      ['S6–10', 'Jul ’27'],
      ['S11–15', 'Nov ’27'],
      ['S16–20', 'Jan ’28'],
      ['S21–23', 'Mar 13'],
    ]);
    expect(greys.rows[2]?.text).toBe('Seasons 6 to 10 done by July 2027');
    expect(greys.rows[5]?.text).toBe('Seasons 21 to 23 done March 13, 2028');
    // S2–5 runs from S2's first night to S5's last
    expect(greys.rows[1]?.from).toBeCloseTo(9 / 467);
    expect(greys.rows[1]?.to).toBeCloseTo(100 / 467);
  });

  it('gives up to 10 seasons a row each', () => {
    const ten = plan({ seasons: GREYS.slice(0, 10) });
    expect(ten.grouped).toBe(false);
    expect(ten.rows.map((row) => row.label)).toEqual([
      'S1',
      'S2',
      'S3',
      'S4',
      'S5',
      'S6',
      'S7',
      'S8',
      'S9',
      'S10',
    ]);
    expect(ten.halfway).toBeNull();
  });

  it('groups from 11 seasons, a lone last season keeping its own label', () => {
    const eleven = plan({ seasons: GREYS.slice(0, 11) });
    expect(eleven.rows.map((row) => row.label)).toEqual([
      'S1',
      'S2–5',
      'S6–10',
      'S11',
    ]);
    expect(eleven.rows[3]?.text).toMatch(/^Season 11 done /);
  });

  it('counts the rows a show draws (the placeholder’s rows)', () => {
    expect(ladderRowCount(23)).toBe(6);
    expect(ladderRowCount(11)).toBe(4);
    expect(ladderRowCount(10)).toBe(10);
    expect(ladderRowCount(3)).toBe(3);
  });

  it('marks halfway, the night half the episodes are watched', () => {
    // 233 of 467 by Fri Jul 23, 2027: 232 days from tonight
    expect(greys.halfway).toEqual({
      at: 232 / 467,
      label: 'Halfway · Jul 23',
      text: 'Halfway on July 23, 2027',
    });
  });

  it('marks halfway on weekends too', () => {
    // 4 a night: 117 nights; half (233) is watched on the 59th, Sat Jun 26, 2027
    const weekends = plan({ mode: 'weekends', perNight: 4, seasons: GREYS });
    expect(weekends.nights).toBe(117);
    expect(weekends.halfway?.at).toBeCloseTo(205 / 409);
    expect(weekends.halfway?.label).toBe('Halfway · Jun 26');
  });

  it('says how far off only for a plan of a year or more', () => {
    expect(plan({ perNight: 2, seasons: GREYS }).fromTonight).toBeNull();
    expect(
      plan({ mode: 'weekends', perNight: 1, seasons: GREYS }).fromTonight,
    ).toBe('4 years 5 months from tonight');
    expect(plan({ mode: 'weekends', perNight: 1 }).fromTonight).toBe(
      '1 year 9 months from tonight',
    );
  });
});

describe('the axis', () => {
  it('names each month from tonight, every other one on a phone', () => {
    const { ticks } = plan({ mode: 'weekends', perNight: 4 });
    expect(ticks).toEqual([
      { at: 29 / 164, label: 'Jan', narrow: false },
      { at: 60 / 164, label: 'Feb', narrow: true },
      { at: 88 / 164, label: 'Mar', narrow: false },
      { at: 119 / 164, label: 'Apr', narrow: true },
      { at: 149 / 164, label: 'May', narrow: false },
    ]);
  });

  it('names the years and July on a plan of a year or more', () => {
    const { ticks } = plan({ perNight: 1, seasons: GREYS });
    expect(ticks).toEqual([
      { at: 210 / 467, label: 'Jul', narrow: true },
      { at: 394 / 467, label: '2028', narrow: true },
    ]);
  });

  it('keeps a tick clear of Tonight and of the axis’ end', () => {
    // Dark at 1 a night: 26 days, Dec 1 among them
    const ticksFrom = (today: string) =>
      plan({ perNight: 1, seasons: [10, 8, 8], today }).ticks;
    // 2 days in: under Tonight's label
    expect(ticksFrom('2026-11-29')).toEqual([]);
    // the last night: room at the end of a wide axis, not a narrow one
    expect(ticksFrom('2026-11-06')).toEqual([
      { at: 25 / 26, label: 'Dec', narrow: false },
    ]);
    expect(ticksFrom('2026-11-08')).toEqual([
      { at: 23 / 26, label: 'Dec', narrow: true },
    ]);
    // a year label is wider: 51 days of 467 is too close to Tonight
    expect(
      plan({ perNight: 1, seasons: GREYS, today: '2026-11-11' }).ticks.map(
        (tick) => tick.label,
      ),
    ).toEqual(['Jul', '2028']);
  });
});

describe('landingLabel', () => {
  it('says where a pace lands: the day within three months, else the month', () => {
    const at = (perNight: number) =>
      landingLabel({ mode: 'every', perNight, seasons: GREYS, today: TONIGHT });
    expect([1, 2, 3, 4].map(at)).toEqual([
      'Mar ’28',
      'Jul ’27',
      'May ’27',
      'Mar ’27',
    ]);
    expect(
      landingLabel({
        mode: 'every',
        perNight: 2,
        seasons: [10, 8, 8],
        today: '2026-11-11',
      }),
    ).toBe('Nov 23');
  });
});

describe('a season with no episodes', () => {
  it('ends where the season before it ended', () => {
    const result = plan({ perNight: 1, seasons: [2, 0, 2] });
    expect(result.rows.map((row) => row.date)).toEqual([
      'Dec 4',
      'Dec 4',
      'Dec 6',
    ]);
  });
});
