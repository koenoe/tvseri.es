import { DURATION_BUCKETS } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { DURATION_CELLS, decadeWidth } from '@/lib/discover/hub/hubLayout';
import { DECADE_TILES } from '@/lib/discover/hubTiles';

import { DECADE_PLACES } from './DecadeGrid';
import { DURATION_CELL } from './DurationRow';

/** Tailwind's spacing step is 4px: `w-35` is 140px, `w-37.5` 150px */
const widthClass = (px: number) => `w-${px / 4}`;

describe('the hub’s classes and the numbers the app reads', () => {
  it('draws each Duration door at its shared width and share', () => {
    for (const bucket of DURATION_BUCKETS) {
      const { grow, width } = DURATION_CELLS[bucket];
      const classes = DURATION_CELL[bucket].split(' ');
      expect(classes).toContain(widthClass(width));
      if (grow !== null) {
        expect(classes).toContain(`lg:grow-[${grow}]`);
      }
    }
  });

  it('draws each phone decade door at its shared width', () => {
    for (const { name } of DECADE_TILES) {
      expect(DECADE_PLACES[name]?.width).toBe(widthClass(decadeWidth(name)));
    }
  });
});
