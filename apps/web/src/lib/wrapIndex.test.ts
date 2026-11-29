import { describe, expect, it } from 'vitest';

import wrapIndex from './wrapIndex';

describe('wrapIndex', () => {
  it('loops past the last item to the first and back', () => {
    expect(wrapIndex(10, 10)).toBe(0);
    expect(wrapIndex(-1, 10)).toBe(9);
    expect(wrapIndex(4, 10)).toBe(4);
  });

  it('is 0 without items', () => {
    expect(wrapIndex(3, 0)).toBe(0);
  });
});
