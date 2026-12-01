import { describe, expect, it } from 'vitest';
import {
  buildDecadeTiles,
  buildDurationTiles,
  buildLinkTiles,
  countKey,
  wordmarkNetwork,
} from './hubTileModel';
import {
  COUNTRY_TILES,
  DECADE_TILES,
  LANGUAGE_TILES,
  NETWORK_TILES,
  THEME_TILES,
} from './hubTiles';

const TMDB = 'https://image.tmdb.org/t/p';

describe('buildLinkTiles', () => {
  const counts = new Map([
    ['country:gb', 7240],
    ['country:dk', 1120],
  ]);
  const tiles = buildLinkTiles(COUNTRY_TILES, counts);

  it('links every tile to its landing, in its fixed order', () => {
    expect(tiles.map((tile) => [tile.name, tile.href])).toEqual([
      ['United Kingdom', '/country/gb'],
      ['Germany', '/country/de'],
      ['Spain', '/country/es'],
      ['Denmark', '/country/dk'],
      ['All countries', '/country'],
    ]);
  });

  it('prints the count, or the hand-written line', () => {
    expect(tiles[0]?.line).toBe('7,240 series');
    expect(tiles[3]?.line).toBe('1,120 series');
    expect(tiles[4]?.line).toBe('By where a series is made');
    expect(tiles[4]?.look).toEqual({ kind: 'calm' });
  });

  it('leaves the line empty when a count is missing', () => {
    expect(tiles[1]?.line).toBe('');
  });

  it('dresses a tile with its show backdrop, or a deck of posters, with no API read', () => {
    expect(tiles[0]?.look).toEqual({
      image: `${TMDB}/w1920_and_h1080_multi_faces/8rvLEmdI4gLrMO1rLqbNdnNcPFE.jpg`,
      kind: 'backdrop',
      position: 'center 25%',
    });
    const bbcOne = buildLinkTiles(NETWORK_TILES, new Map())[3];
    expect(bbcOne?.look).toEqual({
      kind: 'deck',
      posters: [
        `${TMDB}/w300_and_h450_bestv2/vFn0nLPcIggPH5LTWWaJ2hcsGlc.jpg`,
        `${TMDB}/w300_and_h450_bestv2/1MccRnw41qQjREuZkovqP2UX1i3.jpg`,
        `${TMDB}/w300_and_h450_bestv2/pBAp7VfKVQKQIiLRJHZSMGtyXAB.jpg`,
      ],
    });
  });

  it('puts a network’s wordmark on its tile where one is known, the name stays', () => {
    const wordmark = {
      ratio: 2.5,
      silhouette: true,
      src: 'https://image.tmdb.org/t/p/w500/hbo.png',
    };
    const tiles = buildLinkTiles(
      NETWORK_TILES,
      new Map(),
      new Map([['/network/hbo', wordmark]]),
    );
    expect(tiles[1]).toMatchObject({ name: 'HBO', wordmark });
    expect(tiles[0]?.wordmark).toBeUndefined();
    expect(tiles[4]?.wordmark).toBeUndefined();
  });

  it('names the network of a network tile, for its wordmark', () => {
    expect(NETWORK_TILES.map(wordmarkNetwork)).toEqual([
      'apple-tv',
      'hbo',
      'netflix',
      'bbc-one',
      undefined,
    ]);
    expect(COUNTRY_TILES.map(wordmarkNetwork)).toEqual(
      COUNTRY_TILES.map(() => undefined),
    );
  });

  it('has art for every dressed tile', () => {
    const looks = [
      ...[COUNTRY_TILES, LANGUAGE_TILES, NETWORK_TILES, THEME_TILES].flatMap(
        (entries) => buildLinkTiles(entries, new Map()),
      ),
      ...buildDecadeTiles(DECADE_TILES, undefined),
    ].map((tile) => tile.look);
    for (const look of looks) {
      if (look.kind === 'backdrop') {
        expect(look.image).toMatch(
          /^https:\/\/image\.tmdb\.org\/t\/p\/.+\.jpg$/,
        );
      } else if (look.kind === 'deck') {
        expect(look.posters).toHaveLength(3);
        for (const poster of look.posters) {
          expect(poster).toMatch(/^https:\/\/image\.tmdb\.org\/t\/p\/.+\.jpg$/);
        }
      }
    }
  });
});

describe('the hand-picked art', () => {
  it('draws no backdrop or poster twice: every section is on the page at once', () => {
    const tiles = [
      ...[COUNTRY_TILES, LANGUAGE_TILES, NETWORK_TILES, THEME_TILES].flatMap(
        (entries) => buildLinkTiles(entries, new Map()),
      ),
      ...buildDecadeTiles(DECADE_TILES, undefined),
    ];
    const images = tiles.flatMap((tile) =>
      tile.look.kind === 'backdrop'
        ? [tile.look.image]
        : tile.look.kind === 'deck'
          ? tile.look.posters
          : [],
    );
    expect(new Set(images).size).toBe(images.length);
  });
});

describe('buildDecadeTiles', () => {
  it('links each decade to its landing, Before 1990 to every decade, and counts Before 1990', () => {
    const tiles = buildDecadeTiles(DECADE_TILES, 2310);
    expect(tiles.map((tile) => [tile.name, tile.href])).toEqual([
      ['2020s', '/decade/2020s'],
      ['2010s', '/decade/2010s'],
      ['2000s', '/decade/2000s'],
      ['1990s', '/decade/1990s'],
      ['Before 1990', '/decade'],
    ]);
    expect(tiles[1]?.line).toBe('Peak TV');
    expect(tiles[4]?.line).toBe('2,310 series');
  });
});

describe('buildDurationTiles', () => {
  it('puts the API tiles in their fixed order, dressed, each linked to its landing; an exact count printed (Under 6 hours as miniseries)', () => {
    const preview = [
      { backdrop: null, id: 1, poster: 'a' },
      { backdrop: 'b-bd', id: 2, poster: 'b' },
      { backdrop: null, id: 3, poster: 'c' },
    ];
    const tiles = buildDurationTiles([
      { bucket: 'one-weekend', count: 2410, exact: false, listed: 20, preview },
      {
        bucket: 'under-6-hours',
        count: 1104,
        exact: true,
        listed: 20,
        preview,
      },
    ]);
    expect(tiles[0]).toMatchObject({
      bucket: 'under-6-hours',
      href: '/duration/under-6-hours',
      line: '1,104 miniseries',
      lineGlyph: 'layers',
      look: { image: 'b-bd', kind: 'backdrop' },
      name: 'Under 6 hours',
    });
    // an estimated count is never printed as a number: One weekend says
    // its length instead, by its clock
    expect(tiles[1]).toMatchObject({
      bucket: 'one-weekend',
      href: '/duration/one-weekend',
      line: '6 to 10 hours',
      lineGlyph: 'clock',
      look: { kind: 'deck', posters: ['a', 'b', 'c'] },
      name: 'One weekend',
    });
  });

  it('draws the calm icon, not a blank tile, when a preview has no art', () => {
    const tiles = buildDurationTiles([
      {
        bucket: 'one-weekend',
        count: 10,
        exact: false,
        listed: 20,
        preview: [],
      },
      {
        bucket: 'under-6-hours',
        count: 1104,
        exact: true,
        listed: 20,
        preview: [],
      },
    ]);
    expect(tiles.map((tile) => tile.look)).toEqual([
      { kind: 'calm' },
      { kind: 'calm' },
    ]);
  });
});

describe('buildDurationTiles: a tile needs a list to open', () => {
  it('leaves out a tile whose list holds under three shows; the others keep their order', () => {
    const preview = [{ backdrop: null, id: 1, poster: 'a' }];
    const tiles = buildDurationTiles([
      { bucket: 'one-weekend', count: 2410, exact: false, listed: 1, preview },
      { bucket: 'one-season', count: 900, exact: false, listed: 2, preview },
      {
        bucket: 'complete-stories',
        count: 9870,
        exact: true,
        listed: 20,
        preview,
      },
      { bucket: 'under-6-hours', count: 1104, exact: true, listed: 3, preview },
    ]);
    expect(tiles.map((tile) => tile.name)).toEqual([
      'Under 6 hours',
      'Complete stories',
    ]);
  });
});

describe('buildDurationTiles: a deck needs three posters', () => {
  it('fans the three shows that have posters, skipping one without', () => {
    const preview = [
      { backdrop: null, id: 1, poster: 'a' },
      { backdrop: 'b-bd', id: 2, poster: null },
      { backdrop: null, id: 3, poster: 'c' },
      { backdrop: null, id: 4, poster: 'd' },
    ];
    const [tile] = buildDurationTiles([
      { bucket: 'one-weekend', count: 10, exact: false, listed: 20, preview },
    ]);
    expect(tile?.look).toEqual({ kind: 'deck', posters: ['a', 'c', 'd'] });
  });

  it('draws the calm tile, not a deck of one or two', () => {
    const preview = [
      { backdrop: null, id: 1, poster: 'a' },
      { backdrop: null, id: 2, poster: 'b' },
    ];
    const [tile] = buildDurationTiles([
      { bucket: 'one-season', count: 10, exact: false, listed: 20, preview },
    ]);
    expect(tile?.look).toEqual({ kind: 'calm' });
  });
});

describe('helpers', () => {
  it('keys counts by landing', () => {
    expect(countKey({ slug: 'gb', type: 'country' })).toBe('country:gb');
  });
});

describe('the hand-picked tiles', () => {
  // a tile that counted something else than the page it opens read
  // "Denmark and Sweden · 2,434" over a page saying "Denmark · 3,119"
  it.each([
    ['country', COUNTRY_TILES],
    ['language', LANGUAGE_TILES],
    ['network', NETWORK_TILES],
    ['theme', THEME_TILES],
  ] as const)('%s: each count is the landing the tile opens', (_, entries) => {
    for (const entry of entries) {
      if (entry.count) {
        expect(`/${entry.count.type}/${entry.count.slug}`).toBe(entry.href);
      }
    }
  });
});
