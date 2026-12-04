import { rankKnownFor } from '@tvseri.es/utils';
import { describe, expect, it } from 'vitest';

import { cranston } from '../../../e2e/stub-api/fixtures/person/cranston.ts';
import { reddick } from '../../../e2e/stub-api/fixtures/person/reddick.ts';
import { type KnownForTile, toKnownForTile } from './knownFor';

describe('toKnownForTile', () => {
  it('links a series to its page and labels it with its lines', () => {
    expect(
      toKnownForTile({
        id: 1396,
        kind: 'series',
        line1: 'Walter White',
        line2: '62 episodes',
        posterImage: 'https://image.tmdb.org/1396.jpg',
        slug: 'breaking-bad',
        title: 'Breaking Bad',
      }),
    ).toEqual({
      aria: 'Breaking Bad, Walter White, 62 episodes',
      href: '/1396/breaking-bad',
      id: 1396,
      line1: 'Walter White',
      line2: '62 episodes',
      poster: 'https://image.tmdb.org/1396.jpg',
      title: 'Breaking Bad',
    });
  });

  it('shows a film without a link, and leaves an empty line out of the label', () => {
    expect(
      toKnownForTile({
        id: 9,
        kind: 'film',
        line1: 'Film',
        line2: '',
        posterImage: 'https://image.tmdb.org/trumbo.jpg',
        title: 'Trumbo',
      }),
    ).toEqual({
      aria: 'Trumbo, Film',
      id: 9,
      line1: 'Film',
      line2: '',
      poster: 'https://image.tmdb.org/trumbo.jpg',
      title: 'Trumbo',
    });
  });
});

/**
 * The tiles the web's own ranking drew for the stub fixtures before the
 * ranking moved to the API: the API's answer must draw the same page.
 */
describe('Known for draws the page it drew before the move', () => {
  const rows = (tiles: ReadonlyArray<KnownForTile>) =>
    tiles.map((tile) => [
      tile.title,
      tile.line1,
      tile.line2,
      tile.href ?? null,
    ]);
  const drawn = ({ knownFor, shows }: typeof cranston) =>
    rankKnownFor(knownFor, shows.shows).map(toKnownForTile);

  it('Bryan Cranston', () => {
    expect(rows(drawn(cranston))).toEqual([
      ['Breaking Bad', 'Walter White', '62 episodes', '/1396/breaking-bad'],
      [
        'Malcolm in the Middle',
        'Hal',
        '151 episodes',
        '/2004/malcolm-in-the-middle',
      ],
      ['Your Honor', 'Michael Desiato', '20 episodes', '/103768/your-honor'],
      ['Seinfeld', 'Tim Whatley', '7 episodes', '/1400/seinfeld'],
      ['Trumbo', 'Film', '2015', null],
    ]);
  });

  it('Lance Reddick', () => {
    expect(rows(drawn(reddick))).toEqual([
      ['Fringe', 'Phillip Broyles', '90 episodes', '/1705/fringe'],
      ['Bosch', 'Irvin Irving', '68 episodes', '/9500003/bosch'],
      ['The Wire', 'Cedric Daniels', '60 episodes', '/1438/the-wire'],
      [
        'Resident Evil',
        'Albert Wesker',
        '8 episodes',
        '/9500005/resident-evil',
      ],
      ['John Wick', 'Film', '2014', null],
    ]);
  });
});
