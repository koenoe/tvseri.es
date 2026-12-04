import type { ReturnEstimate } from '@tvseri.es/schemas';
import { returnOutlook } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  confidenceLabel,
  estimateLine,
  estimateNote,
  estimateReason,
  estimateShort,
  estimateWords,
  noEstimateReason,
} from './returnEstimate';

// The day the examples were worked out on
const NOW = Date.parse('2026-12-02T12:00:00Z');

const HBO = { id: 49, name: 'HBO' };
const NETFLIX = { id: 213, name: 'Netflix' };
const PRIME = { id: 1024, name: 'Prime Video' };
const PARAMOUNT = { id: 4330, name: 'Paramount+' };

const estimateOf = (
  premieres: ReadonlyArray<string>,
  network?: Readonly<{ id: number; name: string }>,
  listedEpisodes?: number,
): ReturnEstimate => {
  const estimate = returnOutlook(
    { listedEpisodes, network, premieres },
    NOW,
  )?.estimate;
  if (!estimate) throw new Error('no estimate');
  return estimate;
};

describe('real shows’ words, confidence and reason', () => {
  it.each([
    [
      'The White Lotus',
      estimateOf(['2021-07-11', '2022-10-30', '2025-02-16'], HBO),
      'probably 2027',
      'Low confidence',
      'seasons 16–28 months apart',
    ],
    [
      'The Apprentice',
      estimateOf([
        '2019-10-02',
        '2022-01-06',
        '2023-01-05',
        '2024-02-01',
        '2025-01-30',
        '2026-01-29',
      ]),
      'probably Jan 2027',
      'High confidence',
      'every January or February since 2022',
    ],
    [
      'Full Swing',
      estimateOf(
        ['2023-02-15', '2024-03-06', '2025-02-25', '2026-04-17'],
        NETFLIX,
      ),
      'probably May 2027',
      'High confidence',
      'a season every 12–14 months',
    ],
    [
      'Shrinking',
      estimateOf(['2023-01-26', '2024-10-15', '2026-01-27']),
      'probably mid-2027',
      'Medium confidence',
      'seasons 15–21 months apart',
    ],
    [
      'King of Collectibles',
      estimateOf(['2023-04-28', '2024-06-12', '2025-12-23'], NETFLIX),
      'probably early 2027',
      'Medium confidence',
      'seasons 14–18 months apart',
    ],
    [
      'For All Mankind',
      estimateOf([
        '2019-11-01',
        '2021-02-19',
        '2022-06-09',
        '2023-11-09',
        '2026-03-26',
      ]),
      'probably 2027–28',
      'Low confidence',
      'seasons 16–29 months apart',
    ],
    [
      'The Four Seasons',
      estimateOf(['2025-05-01', '2026-05-28'], NETFLIX),
      'probably mid-2027',
      'Medium confidence',
      'seasons 13 months apart',
    ],
    [
      'Dept. Q',
      estimateOf(['2025-05-29'], NETFLIX),
      'probably 2027',
      'Low confidence',
      'one season; Netflix’s usual gap',
    ],
    [
      'Dept. Q with all 9 listed',
      estimateOf(['2025-05-29'], NETFLIX, 9),
      'probably mid-2027',
      'Medium confidence',
      'one season; Netflix’s usual gap; 9 episodes listed',
    ],
    [
      'The Terminal List: Dark Wolf',
      estimateOf(['2025-08-27'], PRIME),
      'probably 2027–28',
      'Low confidence',
      'one season; Prime Video’s usual gap',
    ],
    [
      'Landman',
      estimateOf(['2024-11-17', '2025-11-16'], PARAMOUNT),
      'later than usual',
      'Low confidence',
      'expected by Nov 2026',
    ],
    [
      'Tokyo Swindlers',
      estimateOf(['2024-07-25'], NETFLIX),
      'later than usual',
      'Low confidence',
      'expected by Nov 2026',
    ],
  ] as const)('%s', (_name, estimate, words, confidence, reason) => {
    expect(estimateWords(estimate)).toBe(words);
    expect(confidenceLabel(estimate.confidence)).toBe(confidence);
    expect(estimateReason(estimate)).toBe(reason);
  });

  it('a late show is “usually back in” its month only when it has a yearly one', () => {
    // Sherwood: Jun 2022, Aug 2024, so due Oct 2026: no month of its own
    const sherwood = estimateOf(['2022-06-13', '2024-08-25']);
    expect(estimateWords(sherwood)).toBe('later than usual');
    expect(estimateReason(sherwood)).toBe('expected by Oct 2026');
    // drifting Sep, Oct, Nov, and no date by February 2027: no month either
    const drift = returnOutlook(
      { premieres: ['2023-09-01', '2024-10-01', '2025-11-01'] },
      Date.parse('2027-02-01T09:00:00Z'),
    )?.estimate;
    expect(drift?.late).toBe(true);
    expect(drift && estimateReason(drift)).toBe('expected by Dec 2026');
    // every January since 2022, and no date by February 2027
    const apprentice = returnOutlook(
      {
        premieres: [
          '2022-01-06',
          '2023-01-05',
          '2024-01-04',
          '2025-01-30',
          '2026-01-29',
        ],
      },
      Date.parse('2027-02-01T09:00:00Z'),
    )?.estimate;
    expect(apprentice && estimateReason(apprentice)).toBe(
      'usually back in January',
    );
  });

  it('builds the one line every place shows', () => {
    const lotus = estimateOf(['2021-07-11', '2022-10-30', '2025-02-16'], HBO);
    expect(estimateLine(4, lotus)).toEqual({
      code: 'S04',
      text: 'S04 · probably 2027',
      words: 'probably 2027',
    });
  });

  it('says two years in full for a screen reader, where the screen shows “2027–28”', () => {
    const forAllMankind = estimateOf([
      '2019-11-01',
      '2021-02-19',
      '2022-06-09',
      '2023-11-09',
      '2026-03-26',
    ]);
    expect(estimateNote(6, forAllMankind)).toEqual({
      confidence: 'low',
      spoken: 'Season 6, probably 2027 or 2028, low confidence',
      text: 'S06 · probably 2027–28',
    });
  });

  it('gives the big key its line, its confidence, and both for a screen reader: the season and month in full', () => {
    const apprentice = estimateOf(['2024-01-20', '2025-01-16', '2026-01-15']);
    expect(estimateNote(21, apprentice)).toEqual({
      confidence: 'high',
      spoken: 'Season 21, probably January 2027, high confidence',
      text: 'S21 · probably Jan 2027',
    });
  });

  it('says why there is none, a gap or a month in the singular where there is one', () => {
    // Ted Lasso
    expect(noEstimateReason({ max: 41, min: 11 })).toBe(
      'Gaps ran 11 to 41 months',
    );
    // The Night Manager
    expect(noEstimateReason({ max: 118, min: 118 })).toBe(
      'One gap of 118 months',
    );
    expect(noEstimateReason(undefined)).toBe('One season, no rhythm yet');
    expect(
      estimateReason({
        basis: { count: 1, kind: 'gaps', max: 1, min: 1 },
        centre: '2027-01',
        confidence: 'medium',
        late: false,
        window: { from: '2027-01', to: '2027-01' },
      }),
    ).toBe('seasons 1 month apart');
  });
});

const month = fc
  .record({
    month: fc.integer({ max: 12, min: 1 }),
    year: fc.integer({ max: 2030, min: 2027 }),
  })
  .map(({ month, year }) => `${year}-${String(month).padStart(2, '0')}`);

const estimate = fc
  .record({
    confidence: fc.constantFrom('high', 'medium', 'low'),
    late: fc.boolean(),
    months: fc.tuple(month, month).map((pair) => pair.sort()),
  })
  .map(
    ({ confidence, late, months: [from, to] }): ReturnEstimate => ({
      basis: { count: 2, kind: 'gaps', max: 14, min: 12 },
      centre: from,
      confidence: late ? 'low' : confidence,
      late,
      window: { from, to },
    }),
  );

describe('estimateWords', () => {
  it('always says “probably” or “later than usual”, from the window, and never names a day', () => {
    fc.assert(
      fc.property(estimate, (value) => {
        const words = estimateWords(value);
        if (value.late) {
          expect(words).toBe('later than usual');
          return;
        }
        expect(words.startsWith('probably ')).toBe(true);
        // a year from the window, or two ("2027–28"), and no day of the month
        const years = [...words.matchAll(/(\d{4})(?:–(\d{2}))?/g)].flatMap(
          ([, first = '', second]) =>
            second ? [first, `${first.slice(0, 2)}${second}`] : [first],
        );
        expect(years.length).toBeGreaterThan(0);
        for (const year of years) {
          expect(year >= value.window.from.slice(0, 4)).toBe(true);
          expect(year <= value.window.to.slice(0, 4)).toBe(true);
        }
        expect(words.replaceAll(/\d{4}(–\d{2})?/g, '')).not.toMatch(/\d/);
      }),
      { numRuns: 300, seed: 20261202 },
    );
  });
});

describe('estimateShort: a phone tile’s line', () => {
  const at = (
    confidence: ReturnEstimate['confidence'],
    from: string,
    to: string,
    late = false,
  ): ReturnEstimate => ({
    basis: { count: 2, kind: 'gaps', max: 14, min: 12 },
    centre: from,
    confidence,
    late,
    window: { from, to },
  });

  it('keeps the month when sure, else the year or two, and says when it is overdue', () => {
    expect(estimateShort(5, at('high', '2027-02', '2027-04'))).toBe(
      'S05 · Mar 2027',
    );
    expect(estimateShort(5, at('medium', '2027-01', '2027-06'))).toBe(
      'S05 · 2027',
    );
    expect(estimateShort(5, at('low', '2027-03', '2027-09'))).toBe(
      'S05 · 2027',
    );
    expect(estimateShort(5, at('low', '2027-09', '2028-06'))).toBe(
      'S05 · 2027–28',
    );
    expect(estimateShort(5, at('low', '2026-01', '2026-06', true))).toBe(
      'S05 · overdue',
    );
  });

  // a third of a 375px phone row (96px, no glyph) holds "S04 · Mar 2027"
  // (88px), about 14 characters
  it('always fits a phone tile', () => {
    fc.assert(
      fc.property(
        estimate,
        fc.integer({ max: 99, min: 1 }),
        (value, season) => {
          expect(estimateShort(season, value).length).toBeLessThanOrEqual(14);
        },
      ),
      { numRuns: 300, seed: 20261204 },
    );
  });
});
