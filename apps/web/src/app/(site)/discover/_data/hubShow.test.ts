import { describe, expect, it } from 'vitest';

import type { TileShow } from '@/app/(site)/_discover/data/tileShow';

import { withYear } from './hubShow';

const SHOW: TileShow = {
  backdrop: null,
  genreIds: [18],
  id: 1396,
  network: 'AMC',
  originalTitle: 'Breaking Bad',
  poster: '/poster.jpg',
  slug: 'breaking-bad',
  title: 'Breaking Bad',
  voteAverage: 8.9,
  voteCount: 16_000,
  year: 2008,
};

describe('withYear (Essentials)', () => {
  // the product's rating is the star and a score out of ten, only where a
  // row is about the score (d1112fb91)
  it('captions a poster with its year alone: no score, no network', () => {
    expect(withYear(SHOW)).toEqual({
      fact: '',
      factGlyph: null,
      id: 1396,
      poster: '/poster.jpg',
      slug: 'breaking-bad',
      title: 'Breaking Bad',
      year: 2008,
    });
  });
});
