import type { WatchProvider } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { heldIds, holdsService } from './sameService';

const provider = (id: number, name: string): WatchProvider => ({
  id,
  logo: `https://image.tmdb.org/t/p/w92/${id}.jpg`,
  logoPath: `/${id}.jpg`,
  name,
});

// TMDB lists some services under another id per region
const PRIME_UK = provider(9, 'Amazon Prime Video');
const PRIME_NL = provider(119, 'Prime Video');
const VIDEOLAND_A = provider(72, 'Videoland');
const VIDEOLAND_B = provider(1234, 'videoland');
const NETFLIX = provider(8, 'Netflix');
const BBC = provider(38, 'BBC iPlayer');

describe('holdsService: a list holds a provider as the same service', () => {
  it('by id', () => {
    expect(holdsService([NETFLIX])(NETFLIX)).toBe(true);
    expect(holdsService([NETFLIX])(BBC)).toBe(false);
  });

  it('as the same connectable service under another region’s id', () => {
    expect(holdsService([PRIME_UK])(PRIME_NL)).toBe(true);
    expect(holdsService([PRIME_NL])(PRIME_UK)).toBe(true);
  });

  it('under the same name and another id', () => {
    expect(holdsService([VIDEOLAND_A])(VIDEOLAND_B)).toBe(true);
  });
});

describe('heldIds: the region’s tiles the picks press', () => {
  it('presses a tile picked under another region’s id', () => {
    expect(heldIds([PRIME_UK, BBC], [NETFLIX, PRIME_NL])).toEqual(
      new Set([PRIME_NL.id]),
    );
  });

  it('presses nothing a pick doesn’t name', () => {
    expect(heldIds([], [NETFLIX, PRIME_NL])).toEqual(new Set());
  });
});
