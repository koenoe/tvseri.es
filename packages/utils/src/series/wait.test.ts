import { describe, expect, it } from 'vitest';

import { heldSeason } from './wait';

const wait = { at: 1, season: 4, until: '2026-12-18' };
const airing = {
  isAllOut: () => false,
  nextEpisodeToAir: { airDate: '2026-12-04' },
  status: 'Returning Series',
};

describe('heldSeason: the wait as every place shows it', () => {
  it('holds while its season isn’t all out', () => {
    expect(heldSeason(wait, airing)).toBe(wait);
  });

  it('ends by itself once the season is all out (the binge day)', () => {
    expect(
      heldSeason(wait, { ...airing, isAllOut: (season) => season === 4 }),
    ).toBeNull();
  });

  it('ends when the show is over: a season that never completes', () => {
    expect(
      heldSeason(wait, {
        ...airing,
        nextEpisodeToAir: null,
        status: 'Canceled',
      }),
    ).toBeNull();
    // Canceled while the rest still airs: still waiting
    expect(heldSeason(wait, { ...airing, status: 'Canceled' })).toBe(wait);
  });

  it('is nothing without a wait', () => {
    expect(heldSeason(null, airing)).toBeNull();
    expect(heldSeason(undefined, airing)).toBeNull();
  });
});
