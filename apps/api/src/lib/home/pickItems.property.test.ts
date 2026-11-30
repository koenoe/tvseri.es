import type { Genre, TvSeries } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { withGenreNames } from './pickItems';
import { pickReasonKeyword } from './picks';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

const LIST: ReadonlyArray<Genre> = [
  { id: 18, name: 'Drama', slug: 'drama' },
  { id: 35, name: 'Comedy', slug: 'comedy' },
  { id: 10765, name: 'Sci-Fi & Fantasy', slug: 'sci-fi-fantasy' },
];

/** A genre as a list item carries it (an id, no name), or named; 99 unknown */
const aGenre = fc.oneof(
  fc.constantFrom(18, 35, 10765, 99).map((id) => ({ id, name: '', slug: '' })),
  fc.constantFrom(...LIST),
);
const aSeries = fc
  .uniqueArray(aGenre, { maxLength: 4, selector: (genre) => genre.id })
  .map((genres) => ({ genres, id: 1, title: 'Boots' }) as unknown as TvSeries);
/** The genre list as TMDB answers it, or not at all (a failed read) */
const aList = fc.subarray([...LIST]);

/**
 * Words that read badly as a reason ("Rape, like …"), from the fix: the
 * oracle, independent of the code's own pattern
 */
const UNFIT = [
  'rape',
  'Rape',
  'sexual abuse',
  'Sexual Assault',
  'child abuse',
  'suicide',
  'teen suicide',
  'self-harm',
  'self harm',
];
const FIT = ['heist', 'dystopia', 'courtroom', 'grape harvest', 'drapery'];

describe('withGenreNames (properties, home-23)', () => {
  it('every genre left is named, in the order it came, from the ids it had', () => {
    fc.assert(
      fc.property(aSeries, aList, (series, list) => {
        const named = withGenreNames(series, list);
        expect(named.genres.every((genre) => genre.name !== '')).toBe(true);
        const ids = series.genres.map((genre) => genre.id);
        const kept = named.genres.map((genre) => ids.indexOf(genre.id));
        expect(kept).toEqual([...kept].sort((a, b) => a - b));
        expect(kept.every((at) => at >= 0)).toBe(true);
      }),
      RUNS,
    );
  });

  it('keeps every genre the list knows', () => {
    fc.assert(
      fc.property(aSeries, (series) => {
        const named = withGenreNames(series, LIST);
        expect(named.genres.map((genre) => genre.id)).toEqual(
          series.genres.map((genre) => genre.id).filter((id) => id !== 99),
        );
      }),
      RUNS,
    );
  });

  it('is idempotent, and a series already named is returned as it is', () => {
    fc.assert(
      fc.property(aSeries, aList, (series, list) => {
        const once = withGenreNames(series, list);
        expect(withGenreNames(once, list)).toBe(once);
      }),
      RUNS,
    );
  });
});

describe('pickReasonKeyword (properties, home-23)', () => {
  it('never picks a keyword that reads badly; otherwise the first one', () => {
    const aKeyword = fc.record({
      id: fc.nat(),
      name: fc.constantFrom(...UNFIT, ...FIT),
    });
    fc.assert(
      fc.property(fc.array(aKeyword, { maxLength: 6 }), (keywords) => {
        const picked = pickReasonKeyword(keywords);
        const fit = keywords.filter((keyword) => FIT.includes(keyword.name));
        expect(picked).toBe(fit[0]);
      }),
      RUNS,
    );
  });
});
