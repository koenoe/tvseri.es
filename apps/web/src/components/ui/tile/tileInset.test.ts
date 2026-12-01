import { describe, expect, it } from 'vitest';

import { TILE_INSET, type TileInsetSize } from './tileInset';

const SIZES: ReadonlyArray<TileInsetSize> = ['compact', 'small', 'big'];

/** Tailwind spacing steps are quarters of 16px: `bottom-2.5` is 10px */
const px = (classes: string, prefix: string, md = false) => {
  const pattern = md
    ? new RegExp(`md:${prefix}-([0-9.]+)`)
    : new RegExp(`(?:^| )${prefix}-([0-9.]+)`);
  const step = pattern.exec(classes)?.[1];
  return step === undefined ? Number.NaN : Number(step) * 4;
};

describe('TILE_INSET', () => {
  it.each(SIZES)('%s: text sits 12 / 10 on a phone', (size) => {
    const { caption, pad } = TILE_INSET[size];
    expect(px(caption, 'left')).toBe(12);
    expect(px(caption, 'right')).toBe(12);
    expect(px(caption, 'bottom')).toBe(10);
    expect(px(pad, 'px')).toBe(12);
    expect(px(pad, 'py')).toBe(10);
  });

  it.each([
    ['compact', 16],
    ['small', 20],
    ['big', 32],
  ] as const)(
    '%s: from md the sides are %ipx and the bottom 2px tighter',
    (size, side) => {
      const { caption, pad } = TILE_INSET[size];
      expect(px(caption, 'left', true)).toBe(side);
      expect(px(caption, 'right', true)).toBe(side);
      expect(px(caption, 'bottom', true)).toBe(side - 2);
      expect(px(pad, 'px', true)).toBe(side);
      expect(px(pad, 'py', true)).toBe(side - 2);
    },
  );

  it.each(SIZES)(
    '%s: a logo foot shares the text sides from md, bottom level',
    (size) => {
      const { caption, logo } = TILE_INSET[size];
      const side = px(caption, 'left', true);
      expect(px(logo, 'left', true)).toBe(side);
      expect(px(logo, 'right', true)).toBe(side);
      expect(px(logo, 'bottom', true)).toBe(side);
    },
  );
});
