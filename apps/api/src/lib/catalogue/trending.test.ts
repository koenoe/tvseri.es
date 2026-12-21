import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { newSeasonsFirst } from './trending';

const TODAY = '2026-12-21';

const show = (id: number, ...starts: ReadonlyArray<string>) => ({
  id,
  seasons: starts.map((airDate, index) => ({
    airDate,
    episodeCount: 8,
    seasonNumber: index + 1,
    title: `Season ${index + 1}`,
  })) as never,
});

describe('newSeasonsFirst', () => {
  it('a season older than 30 days no longer opens Home, whatever its rank', () => {
    const shows = [
      show(1, '2023-12-19', '2026-11-12'),
      show(2, '2026-10-20'),
      show(3, '2021-08-31', '2026-12-10'),
      show(4, '2026-11-21'),
    ];

    expect(newSeasonsFirst([1, 2, 3, 4], shows, TODAY)).toEqual([3, 4, 1, 2]);
  });

  it('a season that has only been announced does not make a series new', () => {
    const shows = [show(1, '2024-01-01', '2027-01-05'), show(2, '2026-12-01')];

    expect(newSeasonsFirst([1, 2], shows, TODAY)).toEqual([2, 1]);
  });

  it('keeps every series once, and the list order when none is known', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.nat(500), { maxLength: 30 }),
        fc.array(fc.nat(120), { maxLength: 30 }),
        (ids, ages) => {
          const shows = ids.map((id, index) =>
            show(
              id,
              new Date(Date.parse(TODAY) - (ages[index] ?? 0) * 86_400_000)
                .toISOString()
                .slice(0, 10),
            ),
          );
          const ordered = newSeasonsFirst(ids, shows, TODAY);

          expect([...ordered].sort((a, b) => a - b)).toEqual(
            [...ids].sort((a, b) => a - b),
          );
          expect(newSeasonsFirst(ids, [], TODAY)).toEqual(ids);
        },
      ),
    );
  });
});
