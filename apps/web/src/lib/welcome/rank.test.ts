import { describe, expect, it } from 'vitest';

import {
  orderWatchingCandidates,
  pickWelcomeTop,
  type RankableCandidate,
} from './rank';

const show = (
  id: number,
  overrides: Partial<RankableCandidate> = {},
): RankableCandidate => ({
  backdrop: `https://image.tmdb.org/t/p/w1280/${id}.jpg`,
  hasAired: true,
  id,
  subline: null,
  ...overrides,
});

describe('pickWelcomeTop', () => {
  it('picks the top hot series that streams on the member’s services over raw discover #1', () => {
    const lawAndOrder = show(549, { subline: 'Prime Video' });
    const severance = show(95396, { subline: 'Apple TV+' });
    const pluribus = show(225171);

    const pick = pickWelcomeTop({
      hot: [pluribus, severance],
      mine: [lawAndOrder, severance],
    });

    expect(pick).toEqual({ candidate: severance, onServices: true });
  });

  it('falls back to the #1 hot series when no hot show appears on the member’s services', () => {
    const lawAndOrder = show(549, { subline: 'Prime Video' });
    const pluribus = show(225171);

    const pick = pickWelcomeTop({
      hot: [pluribus],
      mine: [lawAndOrder],
    });

    expect(pick).toEqual({ candidate: pluribus, onServices: false });
  });

  it('skips hot candidates without a backdrop', () => {
    const noArt = show(1, { backdrop: null });
    const withArt = show(2);

    expect(pickWelcomeTop({ hot: [noArt, withArt], mine: [] })).toEqual({
      candidate: withArt,
      onServices: false,
    });
  });
});

describe('orderWatchingCandidates', () => {
  it('promotes hot shows on the member’s services ahead of non-hot discover items, keeping service sublines', () => {
    const lawAndOrder = show(549, { subline: 'Prime Video' });
    const severance = show(95396, { subline: 'Apple TV+' });
    const pluribus = show(225171);

    const ordered = orderWatchingCandidates({
      hot: [pluribus, show(95396)],
      mine: [lawAndOrder, severance],
    });

    expect(ordered.map((c) => [c.id, c.subline])).toEqual([
      [95396, 'Apple TV+'],
      [549, 'Prime Video'],
      [225171, null],
    ]);
  });
});
