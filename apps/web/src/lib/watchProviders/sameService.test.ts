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
// a plan of Netflix, its own pick (owner, 16 Dec): it syncs as Netflix, but
// picking one never picks the other
const NETFLIX_ADS = provider(1796, 'Netflix Standard with Ads');
const NETFLIX_BASIC_ADS = provider(9999, 'Netflix basic with Ads');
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

  it('never as another plan of it: Netflix and Netflix with Ads are two picks', () => {
    expect(holdsService([NETFLIX])(NETFLIX_ADS)).toBe(false);
    expect(holdsService([NETFLIX_ADS])(NETFLIX)).toBe(false);
    expect(holdsService([NETFLIX])(NETFLIX_BASIC_ADS)).toBe(false);
    expect(holdsService([NETFLIX_BASIC_ADS])(NETFLIX_ADS)).toBe(false);
  });
});

describe('heldIds: the region’s tiles the picks press', () => {
  it('presses a tile picked under another region’s id', () => {
    expect(heldIds([PRIME_UK, BBC], [NETFLIX, PRIME_NL])).toEqual(
      new Set([PRIME_NL.id]),
    );
  });

  it('presses Netflix alone when Netflix is picked, and the plan with Ads alone when it is', () => {
    expect(heldIds([NETFLIX], [NETFLIX, NETFLIX_ADS])).toEqual(
      new Set([NETFLIX.id]),
    );
    expect(heldIds([NETFLIX_ADS], [NETFLIX, NETFLIX_ADS])).toEqual(
      new Set([NETFLIX_ADS.id]),
    );
  });

  it('presses nothing a pick doesn’t name', () => {
    expect(heldIds([], [NETFLIX, PRIME_NL])).toEqual(new Set());
  });
});
