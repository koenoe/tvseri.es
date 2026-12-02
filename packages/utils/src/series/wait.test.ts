import { describe, expect, it } from 'vitest';

import { endsWait, isSetAside, movedFrom, waitingSeason } from './wait';

const wait = { at: 1000, season: 4, until: '2026-12-18' };
const airing = { isAllOut: () => false, over: false };

describe('waitingSeason: the wait as every place shows it', () => {
  it('holds while its season isn’t all out', () => {
    expect(waitingSeason(wait, airing)).toBe(wait);
  });

  it('ends by itself once the season is all out (the binge day)', () => {
    expect(
      waitingSeason(wait, { ...airing, isAllOut: (season) => season === 4 }),
    ).toBeNull();
  });

  it('ends when the show is over: a season that never completes', () => {
    expect(waitingSeason(wait, { ...airing, over: true })).toBeNull();
  });

  it('is nothing without a wait', () => {
    expect(waitingSeason(null, airing)).toBeNull();
    expect(waitingSeason(undefined, airing)).toBeNull();
  });
});

describe('isSetAside: out of the "watch this now" blocks', () => {
  it('while the next episode is in the waiting season, or none is left', () => {
    expect(isSetAside(wait, 4)).toBe(true);
    expect(isSetAside(wait, null)).toBe(true);
  });

  it('not while an earlier season is still being watched, nor without a wait', () => {
    expect(isSetAside(wait, 3)).toBe(false);
    expect(isSetAside(null, 4)).toBe(false);
  });
});

describe('endsWait: a new watch of the season after choosing', () => {
  it('ends it', () => {
    expect(endsWait(wait, { seasonNumber: 4, watchedAt: 2000 })).toBe(true);
  });

  it('not a watch from before, another season’s, or with no wait', () => {
    expect(endsWait(wait, { seasonNumber: 4, watchedAt: 500 })).toBe(false);
    expect(endsWait(wait, { seasonNumber: 3, watchedAt: 2000 })).toBe(false);
    expect(endsWait(null, { seasonNumber: 4, watchedAt: 2000 })).toBe(false);
  });
});

describe('movedFrom: the binge day it was chosen with, once TMDB moved it', () => {
  it('names the old day when both are dated and differ', () => {
    expect(movedFrom(wait, '2026-12-25')).toBe('2026-12-18');
    expect(movedFrom(wait, '2026-12-18')).toBeUndefined();
    expect(movedFrom({ until: null }, '2026-12-25')).toBeUndefined();
    expect(movedFrom(wait, null)).toBeUndefined();
  });
});
