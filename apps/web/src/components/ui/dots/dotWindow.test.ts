import { describe, expect, it } from 'vitest';

import {
  DOT_WINDOW,
  dotCentre,
  dotsWidth,
  dotWindow,
  nearestDot,
  scrubTo,
  stepTo,
} from './dotWindow';

describe('dotWindow (Apple TV’s page dots)', () => {
  it('shows every dot full size while they fit the window', () => {
    expect(DOT_WINDOW).toBe(8);
    expect(dotWindow(3, 8)).toEqual({
      first: 0,
      sizes: [8, 8, 8, 8, 8, 8, 8, 8],
    });
  });

  it('rests against the start: only the far end, with more beyond it, shrinks', () => {
    expect(dotWindow(0, 10)).toEqual({
      first: 0,
      sizes: [8, 8, 8, 8, 8, 8, 6, 4, 0, 0],
    });
  });

  it('rests against the end: only the near end shrinks', () => {
    expect(dotWindow(9, 10)).toEqual({
      first: 2,
      sizes: [0, 0, 4, 6, 8, 8, 8, 8, 8, 8],
    });
  });

  it('slides to keep the active one near the middle, both ends shrinking', () => {
    expect(dotWindow(5, 10)).toEqual({
      first: 1,
      sizes: [0, 4, 6, 8, 8, 8, 8, 6, 4, 0],
    });
  });

  it('starts sliding once the active one passes the middle', () => {
    expect(dotWindow(4, 10).first).toBe(0);
    expect(dotWindow(5, 10).first).toBe(1);
  });

  it('never shrinks the active one', () => {
    for (let active = 0; active < 20; active += 1) {
      expect(dotWindow(active, 20).sizes[active]).toBe(8);
    }
  });
});

describe('the row’s geometry: 8px dots 8px apart, a 24px pill', () => {
  it('puts each dot’s centre on the row (from the first dot’s left edge)', () => {
    // current 1: 0 at 4, the pill at 16 to 40, 2 at 48 to 56
    expect(dotCentre(0, 1)).toBe(4);
    expect(dotCentre(1, 1)).toBe(28);
    expect(dotCentre(2, 1)).toBe(52);
  });

  it('is as wide as the pill and the other dots shown', () => {
    expect(dotsWidth(1)).toBe(24);
    expect(dotsWidth(3)).toBe(56);
    expect(dotsWidth(10)).toBe(136);
  });
});

describe('nearestDot (a press anywhere on the row)', () => {
  const window10 = dotWindow(0, 10).sizes;

  it('takes the dot nearest the press', () => {
    expect(nearestDot(0, 0, window10)).toBe(0);
    expect(nearestDot(27, 0, window10)).toBe(1);
    expect(nearestDot(46, 0, window10)).toBe(2);
  });

  it('never takes a dot outside the window', () => {
    expect(nearestDot(500, 0, window10)).toBe(7);
  });
});

describe('scrubTo (a drag along the row)', () => {
  it('moves a dot per dot pitch dragged, within the ends', () => {
    expect(scrubTo(3, 33, 10)).toBe(5);
    expect(scrubTo(3, -20, 10)).toBe(2);
    expect(scrubTo(3, -400, 10)).toBe(0);
    expect(scrubTo(3, 400, 10)).toBe(9);
  });
});

describe('stepTo (a slider’s keys)', () => {
  it('moves one along with the arrows, stopping at the ends', () => {
    expect(stepTo('ArrowRight', 3, 10)).toBe(4);
    expect(stepTo('ArrowUp', 3, 10)).toBe(4);
    expect(stepTo('ArrowLeft', 3, 10)).toBe(2);
    expect(stepTo('ArrowDown', 3, 10)).toBe(2);
    expect(stepTo('ArrowRight', 9, 10)).toBe(9);
    expect(stepTo('ArrowLeft', 0, 10)).toBe(0);
  });

  it('goes to the first and the last on Home and End', () => {
    expect(stepTo('Home', 6, 10)).toBe(0);
    expect(stepTo('End', 2, 10)).toBe(9);
  });

  it('leaves any other key alone', () => {
    expect(stepTo('Enter', 2, 10)).toBeNull();
  });
});
