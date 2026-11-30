import { describe, expect, it } from 'vitest';

import { GO_DEEPER_CARD } from './GoDeeperCard';

describe('GO_DEEPER_CARD', () => {
  // the two-column card needs about 900px: at md it squeezed the posters to
  // 29px in an 800px window (QA-2 B6, fixed in 9d69af305)
  it('lays the card out in two columns from xl only; below it stacks', () => {
    const classes = GO_DEEPER_CARD.split(' ');
    const grid = classes.filter((name) => /(^|:)grid(-cols-|$)/.test(name));
    expect(grid.length).toBeGreaterThan(0);
    for (const name of grid) {
      expect(name, name).toMatch(/^xl:/);
    }
  });
});
