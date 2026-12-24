import type { Premiere, TvSeries } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { onDay } from './premiereDays';

const premiere = (
  date: string,
  daysAway: number,
  { lead, ...images }: Partial<TvSeries> & Pick<Premiere, 'lead'> = {},
): Premiere => ({
  date,
  daysAway,
  kind: 'season-premiere',
  ...(lead && { lead }),
  seasonNumber: 2,
  series: { backdropImage: 'b', posterImage: 'p', ...images } as TvSeries,
});

describe('onDay', () => {
  it('counts the days from the page’s day, not from the day the list was built', () => {
    expect(
      onDay(
        [premiere('2026-11-12', 1), premiere('2026-11-17', 6)],
        '2026-11-12',
      ).map((item) => item.daysAway),
    ).toEqual([0, 5]);
  });

  it('drops premieres that have already aired', () => {
    expect(onDay([premiere('2026-11-11', 0)], '2026-11-12')).toEqual([]);
  });

  it('puts the lead first, whatever its day', () => {
    const list = [
      premiere('2026-11-12', 0),
      premiere('2026-11-15', 3, { lead: true }),
      premiere('2026-11-20', 8),
    ];
    expect(onDay(list, '2026-11-12').map(({ date }) => date)).toEqual([
      '2026-11-15',
      '2026-11-12',
      '2026-11-20',
    ]);
  });

  it('is an all-small row, by day, once the lead has aired or without one (an older answer)', () => {
    const list = [
      premiere('2026-11-12', 0, { lead: true }),
      premiere('2026-11-15', 3),
      premiere('2026-11-20', 8),
    ];
    const next = onDay(list, '2026-11-13');
    expect(next.map(({ date }) => date)).toEqual(['2026-11-15', '2026-11-20']);
    expect(next.some(({ lead }) => lead)).toBe(false);
  });

  it('leaves out one without a poster, and a lead without a backdrop is a small one in its place', () => {
    const list = [
      premiere('2026-11-12', 0, { posterImage: '' }),
      premiere('2026-11-13', 1),
      premiere('2026-11-15', 3, { backdropImage: undefined, lead: true }),
    ];
    const drawn = onDay(list, '2026-11-12');
    expect(drawn.map(({ date }) => date)).toEqual(['2026-11-13', '2026-11-15']);
    expect(drawn.some(({ lead }) => lead)).toBe(false);
  });
});
