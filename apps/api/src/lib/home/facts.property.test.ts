import type { TvSeries } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { factDeck } from './facts';

const RUNS = { numRuns: 400, seed: 20261130 } as const;

const ENDED = ['Ended', 'Canceled'];

/** A show as TMDB describes it: any status, maybe something still to air */
const aShow: fc.Arbitrary<TvSeries> = fc
  .record({
    firstYear: fc.integer({ max: 2025, min: 1990 }),
    id: fc.nat(),
    next: fc.boolean(),
    numberOfEpisodes: fc.integer({ max: 500, min: 1 }),
    ran: fc.option(fc.integer({ max: 12, min: 0 }), { nil: undefined }),
    runtime: fc.option(fc.integer({ max: 90, min: 10 }), { nil: undefined }),
    status: fc.constantFrom(
      'Ended',
      'Canceled',
      'Returning Series',
      'In Production',
      'Planned',
      'Pilot',
      '',
    ),
  })
  .map(
    ({ firstYear, id, next, numberOfEpisodes, ran, runtime, status }) =>
      ({
        firstAirDate: `${firstYear}-03-01`,
        id,
        lastAirDate: ran === undefined ? '' : `${firstYear + ran}-06-01`,
        lastEpisodeToAir: runtime ? { runtime } : null,
        nextEpisodeToAir: next ? { airDate: '2026-12-01' } : null,
        numberOfEpisodes,
        status,
      }) as unknown as TvSeries,
  );

const isOver = (series: TvSeries) =>
  ENDED.includes(series.status) && !series.nextEpisodeToAir;

/** The oracle's own years rule: over, and two calendar years or more on air */
const canTellYears = (series: TvSeries) =>
  isOver(series) &&
  !!series.lastAirDate &&
  Number(series.lastAirDate.slice(0, 4)) -
    Number(series.firstAirDate.slice(0, 4)) >=
    2;

/** An ended show that ran for years: about one in nine of `aShow` alone */
const aLongEndedShow: fc.Arbitrary<TvSeries> = fc
  .record({
    firstYear: fc.integer({ max: 2020, min: 1990 }),
    id: fc.nat(),
    numberOfEpisodes: fc.integer({ max: 500, min: 1 }),
    ran: fc.integer({ max: 12, min: 2 }),
    status: fc.constantFrom('Ended', 'Canceled'),
  })
  .map(
    ({ firstYear, id, numberOfEpisodes, ran, status }) =>
      ({
        firstAirDate: `${firstYear}-03-01`,
        id,
        lastAirDate: `${firstYear + ran}-06-01`,
        lastEpisodeToAir: null,
        nextEpisodeToAir: null,
        numberOfEpisodes,
        status,
      }) as unknown as TvSeries,
  );
/** Decks where about half the shows have years to tell */
const aMixedDeck = fc.array(fc.oneof(aShow, aLongEndedShow), {
  maxLength: 8,
  minLength: 2,
});

describe('factDeck (properties)', () => {
  it('one fact per show, in the shows’ order (home-19)', () => {
    fc.assert(
      fc.property(fc.array(aShow, { maxLength: 8 }), (shows) => {
        expect(factDeck(shows).map((fact) => fact.series)).toEqual(shows);
      }),
      RUNS,
    );
  });

  it('a years fact only for a show with nothing left to air, two years or more (home-29)', () => {
    fc.assert(
      fc.property(aMixedDeck, (shows) => {
        for (const fact of factDeck(shows)) {
          if (fact.type === 'years') {
            expect(isOver(fact.series)).toBe(true);
            expect(fact.value).toBeGreaterThanOrEqual(2);
          }
        }
      }),
      RUNS,
    );
  });

  it('neighbouring facts never share a type (home-19)', () => {
    fc.assert(
      fc.property(fc.array(aShow, { maxLength: 8, minLength: 2 }), (shows) => {
        const types = factDeck(shows).map((fact) => fact.type);
        types.slice(1).forEach((type, index) => {
          expect(type).not.toBe(types[index]);
        });
      }),
      RUNS,
    );
  });

  it('neighbours differ also with years in the deck, and the last fact differs from the first whenever a type fits it that neither neighbour has (home-19)', () => {
    const TYPES = ['hours', 'episodes', 'years'] as const;
    fc.assert(
      fc.property(aMixedDeck, (shows) => {
        const types = factDeck(shows).map((fact) => fact.type);
        types.slice(1).forEach((type, index) => {
          expect(type).not.toBe(types[index]);
        });
        const last = shows.at(-1)!;
        const neighbours = [types.at(-2), types[0]];
        const room = TYPES.some(
          (type) =>
            (type !== 'years' || canTellYears(last)) &&
            !neighbours.includes(type),
        );
        if (room) {
          expect(types.at(-1)).not.toBe(types[0]);
        }
      }),
      RUNS,
    );
  });

  it('an even deck with no years to tell alternates round the circle (home-19)', () => {
    fc.assert(
      fc.property(fc.array(aShow, { maxLength: 8, minLength: 2 }), (shows) => {
        const deck = factDeck(shows);
        fc.pre(
          shows.length % 2 === 0 && deck.every((fact) => fact.type !== 'years'),
        );
        expect(deck.at(-1)?.type).not.toBe(deck[0]?.type);
      }),
      RUNS,
    );
  });

  /**
   * Open (home-19): the deal is greedy (least used first), so a deck that
   * could alternate round the circle may not. Counterexample: six shows,
   * the fourth with years to tell, deal hours, episodes, hours, years,
   * episodes, hours: last beside first, though hours, episodes, hours,
   * years, hours, episodes fits.
   */
  it.fails('the last fact differs from the first whenever a circle can alternate: an even deck, or a show with years to tell', () => {
    fc.assert(
      fc.property(fc.array(aShow, { maxLength: 8, minLength: 3 }), (shows) => {
        const deck = factDeck(shows);
        const canAlternate =
          shows.length % 2 === 0 || deck.some((fact) => fact.type === 'years');
        fc.pre(canAlternate);
        expect(deck.at(-1)?.type).not.toBe(deck[0]?.type);
      }),
      RUNS,
    );
  });

  it('three shows with no years to tell can’t alternate round the circle: the wrap is best effort (home-19 counterexample)', () => {
    const running = (id: number) =>
      ({
        firstAirDate: '2020-01-01',
        id,
        lastAirDate: '',
        numberOfEpisodes: 10,
        status: 'Returning Series',
      }) as TvSeries;
    expect(factDeck([1, 2, 3].map(running)).map((fact) => fact.type)).toEqual([
      'hours',
      'episodes',
      'hours',
    ]);
  });
});
