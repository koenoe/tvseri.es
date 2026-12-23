import type { BingePick, BingeWall, BingeWallKey } from '@tvseri.es/schemas';

/** Walls for the tests of what draws them: a series is its id */

const testPick = (id: number, own: BingePick['own']): BingePick => ({
  covers: { kind: own === 'watching' ? 'rest' : 'season', season: 1 },
  episodes: 8,
  minutes: 400,
  own,
  series: {
    backdropColor: '#000000',
    backdropImage: '/b.jpg',
    genres: [],
    id,
    posterImage: '/p.jpg',
    slug: `show-${id}`,
    title: `Show ${id}`,
  },
});

export const testWall = (
  key: BingeWallKey,
  ids: ReadonlyArray<number>,
  own: BingePick['own'] = null,
): BingeWall => ({ key, picks: ids.map((id) => testPick(id, own)) });
