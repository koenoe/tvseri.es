import { describe, expect, it } from 'vitest';

import { SLOT_WIDTH } from './slotWidth';

describe('SLOT_WIDTH', () => {
  // a single watched episode once stretched its poster across the row
  // (ded81458a): a tile is a fifth of the row whatever the count
  it('is a fifth of the row from md, and never grows into the room left', () => {
    const names = SLOT_WIDTH.split(' ');
    expect(names).toContain('md:basis-[calc((100%-64px)/5)]');
    expect(names).toContain('shrink-0');
    expect(names.some((name) => /(^|:)(grow|flex-1)$/.test(name))).toBe(false);
  });
});
