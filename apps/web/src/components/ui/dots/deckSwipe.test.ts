import { describe, expect, it } from 'vitest';

import { swipeStep } from './deckSwipe';

describe('swipeStep', () => {
  it('goes to the next slide on a swipe to the left', () => {
    expect(swipeStep(-80, 10)).toBe(1);
  });

  it('goes back on a swipe to the right', () => {
    expect(swipeStep(80, -10)).toBe(-1);
  });

  it('ignores a tap and a vertical scroll', () => {
    expect(swipeStep(12, 2)).toBe(0);
    expect(swipeStep(-60, 140)).toBe(0);
  });
});
