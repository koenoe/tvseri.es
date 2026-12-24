import type { TvSeries } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { choosePremieres } from './premiereChoice';

const imageArb = fc.constantFrom('', 'https://image.tmdb.org/t/p/w500/a.jpg');

const draftsArb = fc
  .uniqueArray(
    fc.record({
      backdropImage: imageArb,
      id: fc.integer({ max: 999, min: 1 }),
      popularity: fc.integer({ max: 300, min: 0 }),
      posterImage: fc.oneof(
        { arbitrary: imageArb, weight: 1 },
        { arbitrary: fc.constant('poster.jpg'), weight: 3 },
      ),
      voteCount: fc.integer({ max: 4_000, min: 0 }),
    }),
    { maxLength: 50, selector: ({ id }) => id },
  )
  .chain((list) =>
    fc.tuple(
      ...list.map((series) =>
        fc
          .integer({ max: 28, min: 10 })
          .map((day) => ({ date: `2026-11-${day}`, series })),
      ),
    ),
  )
  .map((drafts) =>
    drafts.map(({ date, series }) => ({ date, series: series as TvSeries })),
  );

const isWellKnown = ({ popularity, voteCount }: TvSeries) =>
  popularity >= 150 || voteCount >= 3_000;

describe('choosePremieres (properties)', () => {
  it('Premieres is short only when the window is: a poster counts before the cut, no series left out is more popular, and the kept go by day (home-36)', () => {
    fc.assert(
      fc.property(draftsArb, (drafts) => {
        const kept = choosePremieres(drafts);
        const ids = kept.map(({ series }) => series.id);
        const drawable = drafts.filter(({ series }) => series.posterImage);
        expect(kept).toHaveLength(Math.min(20, drawable.length));
        expect(kept.every(({ series }) => series.posterImage)).toBe(true);
        const least = Math.min(...kept.map(({ series }) => series.popularity));
        for (const { series } of drawable) {
          if (!ids.includes(series.id)) {
            expect(series.popularity).toBeLessThanOrEqual(least);
          }
        }
        const days = kept.map(({ date }) => date);
        expect(days).toEqual([...days].sort());
      }),
    );
  });

  it('Premieres has one lead at most: the nearest well-known series of the row with a backdrop, none when there is none (home-37)', () => {
    fc.assert(
      fc.property(draftsArb, (drafts) => {
        const kept = choosePremieres(drafts);
        const leads = kept.filter(({ lead }) => lead);
        const fit = kept.filter(
          ({ series }) => series.backdropImage && isWellKnown(series),
        );
        expect(leads).toHaveLength(fit.length > 0 ? 1 : 0);
        for (const lead of leads) {
          expect(fit).toContain(lead);
          expect(fit.every(({ date }) => date >= lead.date)).toBe(true);
          const sameDay = fit.filter(({ date }) => date === lead.date);
          for (const { series } of sameDay) {
            expect(series.popularity).toBeLessThanOrEqual(
              lead.series.popularity,
            );
          }
        }
      }),
    );
  });
});

describe('choosePremieres: well known', () => {
  const draft = (popularity: number, voteCount: number) => ({
    date: '2026-11-20',
    series: {
      backdropImage: 'b.jpg',
      popularity,
      posterImage: 'p.jpg',
      voteCount,
    } as TvSeries,
  });

  it.each([
    [150, 0, true],
    [149.9, 0, undefined],
    [0, 3_000, true],
    [0, 2_999, undefined],
  ])('popularity %d with %d votes: lead %s', (popularity, votes, lead) => {
    expect(choosePremieres([draft(popularity, votes)])[0]?.lead).toBe(lead);
  });
});
