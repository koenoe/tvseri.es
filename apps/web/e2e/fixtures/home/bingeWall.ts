import type { BingePick, BingeWall } from '@tvseri.es/schemas';

import { FIXTURE_TODAY, img, slugify } from './base.ts';
import { isLongTitleDay, withLongTitles } from './longTitles.ts';
import { ok, type StubRoute } from './routes.ts';

/**
 * What to binge: more than a wall draws for each of the four, as the API
 * answers, some of them drawn by a row above it (The Wire is the archive's).
 */

type Input = Readonly<{
  color: string;
  covers: BingePick['covers'];
  episodes: number;
  genre: readonly [id: number, name: string];
  id: number;
  /** The logo's width / height; without one the title is text */
  logo?: number;
  own?: BingePick['own'];
  /** False: TMDB has none without words, so a tall tile keeps the backdrop */
  poster?: boolean;
  runtime: number;
  title: string;
}>;

const CRIME = [80, 'Crime'] as const;
const COMEDY = [35, 'Comedy'] as const;
const DRAMA = [18, 'Drama'] as const;
const SCI_FI = [10765, 'Sci-Fi & Fantasy'] as const;

const season = (number: number) =>
  ({ kind: 'season', season: number }) as const;
const all = (seasons: number) => ({ kind: 'series', seasons }) as const;

const pick = ({
  color,
  covers,
  episodes,
  genre: [genreId, genre],
  id,
  logo,
  own = null,
  poster = true,
  runtime,
  title,
}: Input): BingePick => {
  const slug = slugify(title);
  const image = slug.replaceAll('-', '');
  return {
    covers,
    episodes,
    minutes: episodes * runtime,
    own,
    series: {
      backdropColor: color,
      backdropImage: img(`bw_${image}_bd.jpg`),
      genres: [{ id: genreId, name: genre, slug: slugify(genre) }],
      id,
      posterImage: poster ? img(`bw_${image}_p.jpg`) : '',
      slug,
      title,
      ...(logo && {
        titleTreatmentAspectRatio: logo,
        titleTreatmentImage: img(`bw_${image}_logo.png`),
      }),
    },
  };
};

export const BINGE_WALLS: ReadonlyArray<BingeWall> = [
  {
    key: 'tonight',
    picks: [
      pick({
        color: '#1f2a24',
        covers: season(1),
        episodes: 7,
        genre: DRAMA,
        id: 241259,
        logo: 2.1,
        runtime: 34,
        title: 'Baby Reindeer',
      }),
      pick({
        color: '#2b2320',
        covers: season(1),
        episodes: 6,
        genre: COMEDY,
        id: 2996,
        logo: 3.4,
        runtime: 29,
        title: 'The Office',
      }),
      pick({
        color: '#23303a',
        covers: season(1),
        episodes: 4,
        genre: DRAMA,
        id: 99581,
        logo: 4.6,
        runtime: 53,
        title: 'Unorthodox',
      }),
      pick({
        color: '#31402a',
        covers: season(1),
        episodes: 6,
        genre: COMEDY,
        id: 76669,
        runtime: 23,
        title: 'Derry Girls',
      }),
    ],
  },
  {
    key: 'weekend',
    picks: [
      pick({
        color: '#26302c',
        covers: season(1),
        episodes: 5,
        genre: DRAMA,
        id: 87108,
        logo: 5.2,
        runtime: 65,
        title: 'Chernobyl',
      }),
      pick({
        color: '#3a2a1e',
        covers: season(1),
        episodes: 7,
        genre: DRAMA,
        id: 87739,
        logo: 1.6,
        runtime: 56,
        title: 'The Queen’s Gambit',
      }),
      pick({
        color: '#2c2a22',
        covers: season(1),
        episodes: 8,
        genre: CRIME,
        id: 46648,
        logo: 2.8,
        runtime: 57,
        title: 'True Detective',
      }),
      pick({
        color: '#1b2733',
        covers: season(1),
        episodes: 6,
        genre: CRIME,
        id: 81239,
        logo: 6.1,
        poster: false,
        runtime: 60,
        title: 'Bodyguard',
      }),
      pick({
        color: '#22262b',
        covers: season(1),
        episodes: 10,
        genre: CRIME,
        id: 67744,
        logo: 4.4,
        runtime: 55,
        title: 'Mindhunter',
      }),
    ],
  },
  {
    key: 'month',
    picks: [
      pick({
        color: '#2d3a40',
        covers: all(3),
        episodes: 28,
        genre: DRAMA,
        id: 54344,
        logo: 3.8,
        runtime: 57,
        title: 'The Leftovers',
      }),
      pick({
        color: '#252b30',
        covers: all(4),
        episodes: 45,
        genre: CRIME,
        id: 62560,
        logo: 3.1,
        runtime: 49,
        title: 'Mr. Robot',
      }),
      pick({
        color: '#1d2230',
        covers: all(5),
        episodes: 100,
        genre: SCI_FI,
        id: 1705,
        logo: 4.9,
        runtime: 30,
        title: 'Fringe',
      }),
      pick({
        color: '#3b2f22',
        covers: all(3),
        episodes: 36,
        genre: DRAMA,
        id: 1406,
        logo: 4.2,
        runtime: 55,
        title: 'Deadwood',
      }),
      pick({
        color: '#20303a',
        covers: all(6),
        episodes: 62,
        genre: SCI_FI,
        id: 63639,
        logo: 2.4,
        runtime: 45,
        title: 'The Expanse',
      }),
    ],
  },
  {
    key: 'season',
    picks: [
      pick({
        color: '#1f2426',
        covers: all(5),
        episodes: 60,
        genre: CRIME,
        id: 1438,
        logo: 3.6,
        runtime: 59,
        title: 'The Wire',
      }),
      pick({
        color: '#39271f',
        covers: all(7),
        episodes: 92,
        genre: DRAMA,
        id: 1104,
        logo: 3.3,
        runtime: 47,
        title: 'Mad Men',
      }),
      pick({
        color: '#2a2f33',
        covers: all(6),
        episodes: 75,
        genre: DRAMA,
        id: 46533,
        logo: 5.5,
        runtime: 45,
        title: 'The Americans',
      }),
      pick({
        color: '#2c2526',
        covers: all(4),
        episodes: 74,
        genre: SCI_FI,
        id: 1972,
        logo: 3.9,
        runtime: 46,
        title: 'Battlestar Galactica',
      }),
      pick({
        color: '#33291c',
        covers: all(6),
        episodes: 121,
        genre: SCI_FI,
        id: 4607,
        logo: 4.7,
        runtime: 39,
        title: 'Lost',
      }),
    ],
  },
];

/**
 * A member's own: what is left of a season in Up next, and one from the
 * viewer's own watchlist
 */
const ownWalls = (saved: BingePick): ReadonlyArray<BingeWall> => [
  {
    key: 'tonight',
    picks: [
      pick({
        color: '#2a1416',
        covers: { kind: 'rest', season: 1 },
        episodes: 3,
        genre: CRIME,
        id: 259909,
        logo: 3.2,
        own: 'watching',
        runtime: 51,
        title: 'Dexter: Resurrection',
      }),
    ],
  },
  { key: 'month', picks: [saved] },
];

/** Home's member (`library.ts`) */
export const MEMBER_WALLS = ownWalls(
  pick({
    color: '#20303a',
    covers: all(6),
    episodes: 62,
    genre: SCI_FI,
    id: 63639,
    logo: 2.4,
    own: 'watchlist',
    runtime: 45,
    title: 'The Expanse',
  }),
);

/** The other areas' viewers (`stub-api/fixtures/show/store.ts`) */
const OTHER_WALLS = ownWalls(
  pick({
    color: '#22262c',
    covers: all(4),
    episodes: 39,
    genre: DRAMA,
    id: 76331,
    logo: 5.1,
    own: 'watchlist',
    runtime: 62,
    title: 'Succession',
  }),
);

const wallsOfViewer = (viewer: string | undefined) => {
  switch (viewer) {
    case 'new':
      return [];
    case 'member':
      return MEMBER_WALLS;
    default:
      return OTHER_WALLS;
  }
};

export const BINGE_WALL_ROUTES: Readonly<Record<string, StubRoute>> = {
  '/home/binge-wall': (url, state) => {
    const date = url.searchParams.get('date') ?? '';
    const walls =
      isLongTitleDay(date) || state.longTitles
        ? withLongTitles(BINGE_WALLS)
        : BINGE_WALLS;
    return ok({ date: FIXTURE_TODAY, walls });
  },
  '/me/home/binge-wall': (url, _state, viewer) =>
    ok({
      date: url.searchParams.get('date') ?? FIXTURE_TODAY,
      walls: wallsOfViewer(viewer),
    }),
};
