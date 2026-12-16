import { describe, expect, it } from 'vitest';

import { laneHeight, lanePhoneHeight } from './laneSize';

// The heights the placeholder parity spec measured on the stub's year
describe('laneHeight', () => {
  it('puts the lane’s box around a block’s parts', () => {
    // Genres: nine 34px rows
    expect(laneHeight([9 * 34])).toBe(376);
    expect(lanePhoneHeight([6 * 34])).toBe(270);
    // Biggest night on a phone: the 230px card alone
    expect(lanePhoneHeight([230])).toBe(296);
  });
});
