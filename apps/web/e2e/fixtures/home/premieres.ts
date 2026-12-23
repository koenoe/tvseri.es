import type { Premiere, Premieres, TvSeries } from '@tvseri.es/schemas';

import { FIXTURE_TODAY, series } from './base.ts';
import { PICK_POOL } from './core.ts';
import { ok, type StubRoute } from './routes.ts';

/**
 * The Premieres row (Wed 11 Nov), with the sample shows, images and services.
 */

const HBO_MAX = { id: 3186, logo: 'set_prov_hbomax.png', name: 'HBO Max' };
const IPLAYER = { id: 4, logo: 'st_prov_iplayer.png', name: 'BBC iPlayer' };
const NETFLIX = { id: 213, logo: 'st_prov_netflix.png', name: 'Netflix' };

const show = (
  id: number,
  title: string,
  name: string,
  year: string,
  network?: typeof NETFLIX,
): TvSeries =>
  series({
    backdrop: `st_bd_${name}.jpg`,
    genre: 'Drama',
    id,
    logo: `st_logo_${name}.png`,
    network,
    poster: `st_p_${name}.jpg`,
    title,
    year,
  });

const MOCRO = show(80240, 'Mocro Maffia', 'mocro', '2018');
const DEPT_Q = show(219109, 'Dept. Q', 'deptq', '2025', NETFLIX);
const WHITE_LOTUS = show(
  111803,
  'The White Lotus',
  'whitelotus',
  '2021',
  HBO_MAX,
);
const BARRY = show(73107, 'Barry', 'barry', '2018', HBO_MAX);
const CELEBRITY_TRAITORS = show(
  276880,
  'Celebrity Traitors',
  'celeb',
  '2025',
  IPLAYER,
);
const TRAITORS = show(135753, 'The Traitors', 'traitors', '2022', IPLAYER);
const TASK = show(245941, 'Task', 'task', '2025', HBO_MAX);
const PITT = show(250307, 'The Pitt', 'pitt', '2025', HBO_MAX);

const premiere = (
  series: TvSeries,
  date: string,
  daysAway: number,
  fields: Partial<Premiere>,
): Premiere => ({
  date,
  daysAway,
  kind: 'season-premiere',
  release: 'weekly',
  seasonNumber: 1,
  series,
  ...fields,
});

/** `GET /premieres` on Wed 11 Nov: the row's tickets, in date order */
const PREMIERES: Premieres = {
  date: FIXTURE_TODAY,
  items: [
    premiere(MOCRO, '2026-11-11', 0, {
      release: 'full-season',
      seasonNumber: 7,
    }),
    premiere(DEPT_Q, '2026-11-12', 1, {
      release: 'full-season',
      seasonNumber: 2,
    }),
    premiere(WHITE_LOTUS, '2026-11-17', 6, { seasonNumber: 4 }),
    premiere(BARRY, '2026-11-19', 8, { release: null, seasonNumber: 6 }),
    premiere(CELEBRITY_TRAITORS, '2026-11-21', 10, {
      release: null,
      seasonNumber: 2,
    }),
    premiere(TRAITORS, '2026-12-02', 21, { seasonNumber: 5 }),
    premiere(TASK, '2026-12-15', 34, { seasonNumber: 2 }),
    premiere(PITT, '2027-01-08', 58, { seasonNumber: 3 }),
  ],
};

/**
 * The deck, with its lines written out: the pick
 * pool plus the fields `pickWhy` reads. The Studio's first air date sits
 * inside the last twelve months so it reads "New this year".
 */
const DECK_FIELDS: Readonly<Record<string, Partial<TvSeries>>> = {
  Fleabag: { voteAverage: 8.6 },
  'Line of Duty': { voteAverage: 8.2 },
  Shrinking: {
    lastEpisodeToAir: {
      airDate: '2026-04-08',
      description: '',
      episodeNumber: 11,
      hasAired: true,
      id: 3011,
      runtime: 30,
      seasonNumber: 3,
      stillImage: '',
      stillPath: '',
      title: '',
    },
  },
  'The Studio': { firstAirDate: '2025-11-26' },
};

export const PICK_DECK: ReadonlyArray<TvSeries> = PICK_POOL.map((item) => ({
  ...item,
  ...DECK_FIELDS[item.title],
}));

const plusDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 864e5)
    .toISOString()
    .slice(0, 10);

const daysFromToday = (day: string) =>
  Math.round(
    (Date.parse(`${day}T00:00:00Z`) -
      Date.parse(`${FIXTURE_TODAY}T00:00:00Z`)) /
      864e5,
  );

/**
 * `GET /premieres?date=` as the API answers on that day: the fixture's list
 * moved with it (the same days away), so `/`, which asks for the real
 * clock's day, draws the whole row on any day, as on Wed 11 Nov
 */
export function premieresOn(day: string): Premieres {
  const offset = daysFromToday(day);
  if (Number.isNaN(offset) || offset === 0) {
    return PREMIERES;
  }
  const moved = (item: Premiere): Premiere => ({
    ...item,
    date: plusDays(item.date, offset),
  });
  return {
    date: day,
    items: PREMIERES.items.map(moved),
  };
}

export const PREMIERES_ROUTES: Readonly<Record<string, StubRoute>> = {
  '/premieres': (url) =>
    ok(premieresOn(url.searchParams.get('date') ?? FIXTURE_TODAY)),
};
