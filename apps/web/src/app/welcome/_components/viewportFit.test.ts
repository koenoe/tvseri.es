import { describe, expect, it } from 'vitest';

import {
  HISTORY_MAX_SLOTS,
  historyFitCount,
  historySlotClass,
  POSTER_MAX_SLOTS,
  posterSlotClass,
  posterTargetCount,
  SERVICE_MAX_SLOTS,
  serviceRestingCount,
  serviceSlotClass,
} from './viewportFit';

function splitVariants(token: string): ReadonlyArray<string> {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < token.length; i++) {
    const ch = token[i];
    if (ch === '[') {
      depth++;
    } else if (ch === ']') {
      depth--;
    } else if (ch === ':' && depth === 0) {
      parts.push(token.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(token.slice(start));
  return parts;
}

/** Evaluates our narrow set of Tailwind visibility classes at a given viewport. */
function isVisibleAt(
  className: string,
  width: number,
  height: number,
): boolean {
  const tokens = className.split(/\s+/).filter(Boolean);
  let visible = true;
  for (const token of tokens) {
    const parts = splitVariants(token);
    const util = parts.at(-1);
    const conds = parts.slice(0, -1);
    const matches = conds.every((cond) => {
      if (cond === 'md') {
        return width >= 768;
      }
      if (cond === 'max-md') {
        return width < 768;
      }
      if (cond === 'lg') {
        return width >= 1024;
      }
      if (cond === 'max-lg') {
        return width < 1024;
      }
      const minH = /^\[@media\(min-height:(\d+)px\)\]$/.exec(cond);
      if (minH) {
        return height >= Number(minH[1]);
      }
      throw new Error(`Unhandled condition: ${cond}`);
    });
    if (!matches) {
      continue;
    }
    if (util === 'hidden') {
      visible = false;
    } else if (util === 'flex' || util === 'block') {
      visible = true;
    }
  }
  return visible;
}

const WIDTHS = [390, 767, 768, 900, 1023, 1024, 1440] as const;
const HEIGHTS = [
  667, 800, 861, 862, 913, 914, 925, 926, 943, 944, 960, 961, 985, 986, 1049,
  1050, 1051, 1052, 1059, 1060, 1109, 1110, 1173, 1174, 1189, 1190, 1233, 1234,
  1270, 1271, 1297, 1298, 1400,
] as const;

describe('serviceRestingCount', () => {
  // 7 columns of tiles at 768 cut the names off ("BBC iPlay…") and crowded
  // the logos under their + badges: 5 until lg
  it('lays the tiles out 3, 5 and 7 across', () => {
    expect(serviceRestingCount(390, 800)).toBe(6);
    expect(serviceRestingCount(768, 1000)).toBe(10);
    expect(serviceRestingCount(1024, 900)).toBe(14);
  });

  // the card ends above the floating Skip (measured: the two-line title at
  // md, the one-line one from lg): one row rather than a card under Skip
  it('shows only the rows that end above Skip', () => {
    expect(serviceRestingCount(768, 900)).toBe(5);
    expect(serviceRestingCount(768, 926)).toBe(10);
    expect(serviceRestingCount(1023, 1050)).toBe(15);
    expect(serviceRestingCount(1024, 800)).toBe(7);
    expect(serviceRestingCount(1024, 862)).toBe(14);
    expect(serviceRestingCount(1440, 986)).toBe(21);
    expect(serviceRestingCount(1440, 1400)).toBe(35);
    // a phone keeps two rows: its Skip sits under the card
    expect(serviceRestingCount(390, 667)).toBe(6);
  });
});

describe('viewportFit CSS ↔ JS parity', () => {
  it('matches serviceRestingCount at every width and height', () => {
    for (const width of WIDTHS) {
      for (const height of HEIGHTS) {
        const cssCount = Array.from({ length: SERVICE_MAX_SLOTS }, (_, i) =>
          isVisibleAt(serviceSlotClass(i), width, height),
        ).filter(Boolean).length;
        expect(cssCount, `services ${width}×${height}`).toBe(
          serviceRestingCount(width, height),
        );
      }
    }
  });

  it('matches posterTargetCount at every width and height', () => {
    for (const width of WIDTHS) {
      for (const height of HEIGHTS) {
        const cssCount = Array.from({ length: POSTER_MAX_SLOTS }, (_, i) =>
          isVisibleAt(posterSlotClass(i), width, height),
        ).filter(Boolean).length;
        expect(cssCount, `posters ${width}×${height}`).toBe(
          posterTargetCount(width, height),
        );
      }
    }
  });

  it('matches historyFitCount at every height (6 syncable services)', () => {
    for (const height of HEIGHTS) {
      const cssCount = Array.from({ length: HISTORY_MAX_SLOTS }, (_, i) =>
        isVisibleAt(historySlotClass(i), 1280, height),
      ).filter(Boolean).length;
      expect(cssCount, `history h=${height}`).toBe(
        historyFitCount(height, HISTORY_MAX_SLOTS),
      );
    }
  });
});
