import type { PremiereKind, TvSeries } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { choosePremieres } from './premiereChoice';

const imageArb = fc.constantFrom('', 'https://image.tmdb.org/t/p/w500/a.jpg');

const draftsArb = fc
  .uniqueArray(
    fc.record({
      backdropImage: imageArb,
      id: fc.integer({ max: 999, min: 1 }),
      kind: fc.constantFrom<PremiereKind>('new-series', 'season-premiere'),
      popularity: fc.integer({ max: 300, min: 0 }),
      posterImage: fc.oneof(
        { arbitrary: imageArb, weight: 1 },
        { arbitrary: fc.constant('poster.jpg'), weight: 3 },
      ),
      voteCount: fc.oneof(
        fc.integer({ max: 4_000, min: 0 }),
        fc.integer({ max: 110, min: 90 }),
      ),
    }),
    // `max`: most windows hold more than the row does, so the cut is tested
    { maxLength: 50, selector: ({ id }) => id, size: 'max' },
  )
  .chain((list) =>
    fc.tuple(
      ...list.map(({ kind, ...series }) =>
        fc
          .integer({ max: 28, min: 10 })
          .map((day) => ({ date: `2026-11-${day}`, kind, series })),
      ),
    ),
  )
  .map((drafts) =>
    drafts.map(({ series, ...draft }) => ({
      ...draft,
      series: series as TvSeries,
    })),
  );

/** Enough attention: a returning series also has a hundred votes behind it */
const isLookedAt = (kind: PremiereKind, series: TvSeries) =>
  series.popularity >= 10 && (kind === 'new-series' || series.voteCount >= 100);

/** The stronger of its two shares of well known, which is 1 */
const renown = (kind: PremiereKind, { popularity, voteCount }: TvSeries) =>
  Math.max(popularity / (kind === 'new-series' ? 30 : 150), voteCount / 3_000);

const isWellKnown = (kind: PremiereKind, series: TvSeries) =>
  renown(kind, series) >= 1;

describe('choosePremieres (properties)', () => {
  it('Premieres is short only when the window is: a poster and enough attention count before the cut, no series left out is better known, and the kept go by day (home-36)', () => {
    fc.assert(
      fc.property(draftsArb, (drafts) => {
        const kept = choosePremieres(drafts);
        const ids = kept.map(({ series }) => series.id);
        const drawable = drafts.filter(
          ({ kind, series }) => series.posterImage && isLookedAt(kind, series),
        );
        expect(kept).toHaveLength(Math.min(20, drawable.length));
        expect(
          kept.every(
            ({ kind, series }) =>
              series.posterImage && isLookedAt(kind, series),
          ),
        ).toBe(true);
        const least = Math.min(
          ...kept.map(({ kind, series }) => renown(kind, series)),
        );
        for (const { kind, series } of drawable) {
          if (!ids.includes(series.id)) {
            expect(renown(kind, series)).toBeLessThanOrEqual(least);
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
          ({ kind, series }) =>
            series.backdropImage && isWellKnown(kind, series),
        );
        expect(leads).toHaveLength(fit.length > 0 ? 1 : 0);
        for (const lead of leads) {
          expect(fit).toContain(lead);
          expect(fit.every(({ date }) => date >= lead.date)).toBe(true);
          const sameDay = fit.filter(({ date }) => date === lead.date);
          for (const { kind, series } of sameDay) {
            expect(renown(kind, series)).toBeLessThanOrEqual(
              renown(lead.kind, lead.series),
            );
          }
        }
      }),
    );
  });

  it('A premiere never loses its place to more votes or more popularity, and a well-known one never to one that is neither (home-39)', () => {
    const more = fc.record({
      popularity: fc.integer({ max: 200, min: 0 }),
      voteCount: fc.integer({ max: 4_000, min: 0 }),
      which: fc.nat({ max: 49 }),
    });
    fc.assert(
      fc.property(draftsArb, more, (drafts, { which, ...gain }) => {
        const keptIds = (list: typeof drafts) =>
          new Set(choosePremieres(list).map(({ series }) => series.id));
        const before = keptIds(drafts);
        const risen = drafts[which];
        if (risen && before.has(risen.series.id)) {
          const after = keptIds(
            drafts.map((draft) =>
              draft === risen
                ? {
                    ...draft,
                    series: {
                      ...draft.series,
                      popularity: draft.series.popularity + gain.popularity,
                      voteCount: draft.series.voteCount + gain.voteCount,
                    },
                  }
                : draft,
            ),
          );
          expect(after.has(risen.series.id)).toBe(true);
        }

        const known = drafts.filter(
          ({ kind, series }) =>
            series.posterImage &&
            isLookedAt(kind, series) &&
            isWellKnown(kind, series),
        );
        if (known.some(({ series }) => !before.has(series.id))) {
          expect(
            drafts
              .filter(({ series }) => before.has(series.id))
              .every(({ kind, series }) => isWellKnown(kind, series)),
          ).toBe(true);
        }
      }),
    );
  });
});

describe('choosePremieres: well known', () => {
  const draft = (
    kind: PremiereKind,
    popularity: number,
    voteCount: number,
  ) => ({
    date: '2026-11-20',
    kind,
    series: {
      backdropImage: 'b.jpg',
      popularity,
      posterImage: 'p.jpg',
      voteCount,
    } as TvSeries,
  });

  // A new series has no votes and nobody watching yet (Harry Potter scored 45
  // the day before it started)
  it.each([
    ['season-premiere', 150, 100, true],
    ['season-premiere', 149.9, 100, undefined],
    ['season-premiere', 10, 3_000, true],
    ['season-premiere', 10, 2_999, undefined],
    ['new-series', 30, 0, true],
    ['new-series', 29.9, 0, undefined],
  ] as const)(
    '%s, popularity %d with %d votes: lead %s',
    (kind, popularity, votes, lead) => {
      expect(choosePremieres([draft(kind, popularity, votes)])[0]?.lead).toBe(
        lead,
      );
    },
  );
});
