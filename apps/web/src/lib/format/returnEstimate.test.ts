import type { ReturnEstimate } from '@tvseri.es/schemas';
import { returnEstimate } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  confidenceLabel,
  estimateReason,
  estimateSpoken,
  estimateWords,
  noEstimateReason,
} from './returnEstimate';

// The boards' today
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
  const estimate = returnEstimate({ listedEpisodes, network, premieres }, NOW);
  if (!estimate) throw new Error('no estimate');
  return estimate;
};

describe('the boards’ words, confidence and reason', () => {
  it.each([
    [
      'The White Lotus',
      estimateOf(['2021-07-11', '2022-10-30', '2025-02-16'], HBO),
      'probably 2027',
      'Low confidence',
      'Seasons 16–28 months apart',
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
      'Every January or February since 2022',
    ],
    [
      'Full Swing',
      estimateOf(
        ['2023-02-15', '2024-03-06', '2025-02-25', '2026-04-17'],
        NETFLIX,
      ),
      'probably May 2027',
      'High confidence',
      'A season every 12–14 months',
    ],
    [
      'Shrinking',
      estimateOf(['2023-01-26', '2024-10-15', '2026-01-27']),
      'probably mid-2027',
      'Medium confidence',
      'Seasons 15–21 months apart',
    ],
    [
      'King of Collectibles',
      estimateOf(['2023-04-28', '2024-06-12', '2025-12-23'], NETFLIX),
      'probably early 2027',
      'Medium confidence',
      'Seasons 14–18 months apart',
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
      'probably 2027 or 2028',
      'Low confidence',
      'Seasons 16–29 months apart',
    ],
    [
      'The Four Seasons',
      estimateOf(['2025-05-01', '2026-05-28'], NETFLIX),
      'probably mid-2027',
      'Medium confidence',
      'Seasons 13 months apart',
    ],
    [
      'Dept. Q',
      estimateOf(['2025-05-29'], NETFLIX),
      'probably 2027',
      'Low confidence',
      'One season; Netflix’s usual gap',
    ],
    [
      'Dept. Q with all 9 listed',
      estimateOf(['2025-05-29'], NETFLIX, 9),
      'probably mid-2027',
      'Medium confidence',
      'One season; Netflix’s usual gap; 9 episodes listed',
    ],
    [
      'The Terminal List: Dark Wolf',
      estimateOf(['2025-08-27'], PRIME),
      'probably 2027 or 2028',
      'Low confidence',
      'One season; Prime Video’s usual gap',
    ],
    [
      'Landman',
      estimateOf(['2024-11-17', '2025-11-16'], PARAMOUNT),
      'later than usual',
      'Low confidence',
      'Usually back in November',
    ],
    [
      'Tokyo Swindlers',
      estimateOf(['2024-07-25'], NETFLIX),
      'later than usual',
      'Low confidence',
      'Expected by Nov 2026',
    ],
  ] as const)('%s', (_name, estimate, words, confidence, reason) => {
    expect(estimateWords(estimate)).toBe(words);
    expect(confidenceLabel(estimate.confidence)).toBe(confidence);
    expect(estimateReason(estimate)).toBe(reason);
  });

  it('spells the month out for a screen reader', () => {
    const apprentice = estimateOf(['2024-01-20', '2025-01-16', '2026-01-15']);
    expect(estimateSpoken(apprentice)).toBe('probably January 2027');
    const shrinking = estimateOf(['2023-01-26', '2024-10-15', '2026-01-27']);
    expect(estimateSpoken(shrinking)).toBe('probably mid-2027');
  });

  it('says why there is none', () => {
    // Ted Lasso
    expect(noEstimateReason({ max: 41, min: 11 })).toBe(
      'Gaps ran 11 to 41 months',
    );
    expect(noEstimateReason(undefined)).toBe('One season, no rhythm yet');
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
        // a year from the window, and no day of the month
        const years = [...words.matchAll(/\d{4}/g)].map((match) => match[0]);
        expect(years.length).toBeGreaterThan(0);
        for (const year of years) {
          expect(year >= value.window.from.slice(0, 4)).toBe(true);
          expect(year <= value.window.to.slice(0, 4)).toBe(true);
        }
        expect(words.replaceAll(/\d{4}/g, '')).not.toMatch(/\d/);
      }),
      { numRuns: 300, seed: 20261202 },
    );
  });
});
