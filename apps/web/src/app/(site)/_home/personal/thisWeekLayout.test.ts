import { describe, expect, it } from 'vitest';

import { foldedOnPhone } from './thisWeekLayout';

describe('This week for you on a phone', () => {
  // before the script knows the width every ticket is drawn: a phone's CSS
  // keeps the fourth on folded until the pill opens them
  it('folds the tickets past the third until they are opened', () => {
    const five = [0, 1, 2, 3, 4];
    expect(five.map((index) => foldedOnPhone(index, false))).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(five.some((index) => foldedOnPhone(index, true))).toBe(false);
  });
});
