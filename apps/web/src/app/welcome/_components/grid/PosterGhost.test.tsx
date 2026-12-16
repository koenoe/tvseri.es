// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react';
import { WELCOME_LISTS } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it } from 'vitest';

import { PosterTileGhost, posterSubline } from './PosterGhost';

afterEach(cleanup);

describe('posterSubline', () => {
  // The tiles' second line comes from where they come from
  // (`lib/welcome/suggestions.ts`): a ghost without it was one line short
  // under search results and On your services, and the grid grew as they landed
  it('draws it for a search (the year) and a service’s catalogue (the service)', () => {
    expect(posterSubline('search')).toBe(true);
    expect(posterSubline('on-your-services')).toBe(true);
    expect(posterSubline('watching')).toBe(true);
  });

  it('leaves it out for TMDB’s own lists', () => {
    expect(posterSubline('top-rated')).toBe(false);
    expect(posterSubline('trending')).toBe(false);
  });

  it('answers for every list', () => {
    for (const list of WELCOME_LISTS) {
      expect(typeof posterSubline(list)).toBe('boolean');
    }
  });
});

describe('PosterTileGhost', () => {
  it('draws the title line, and the subline only when asked, in the tile’s classes', () => {
    const plain = render(<PosterTileGhost subline={false} />);
    expect(plain.container.querySelectorAll('.text-tile-title')).toHaveLength(
      1,
    );
    expect(plain.container.querySelectorAll('.text-meta')).toHaveLength(0);
    cleanup();
    const withLine = render(<PosterTileGhost subline />);
    expect(withLine.container.querySelectorAll('.text-meta')).toHaveLength(1);
  });
});
