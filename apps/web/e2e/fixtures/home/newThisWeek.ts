import type { NewRelease, NewThisWeek, TvSeries } from '@tvseri.es/schemas';

import { FIXTURE_TODAY, series } from './base.ts';
import { TRENDING } from './core.ts';
import { ok, type StubRoute } from './routes.ts';

/**
 * "New this week" (`GET /home/new-this-week`) on the sample Wed 11 Nov: the
 * week's premieres, those on a service first. It holds the cases a tile
 * draws: a new series part out and one all out, a new season ("Season 3"), a
 * long name without a logo, one without its network and count, and the
 * spotlight's first show, which Home leaves out of the row.
 */

const release = (
  show: TvSeries,
  fields: Partial<NewRelease> = {},
): NewRelease => ({
  seasonNumber: 1,
  series: show,
  ...fields,
});

const LIFES_STILL_UNFAIR = series({
  backdrop: 'pp_revival_bd.jpg',
  genre: 'Comedy',
  id: 940001,
  logo: 'pp_logo_revival.png',
  poster: 'pp_p_revival.jpg',
  title: 'Malcolm in the Middle: Life’s Still Unfair',
  year: '2026',
});

const SNEAKY_PETE = series({
  backdrop: 'pp_sneaky_bd.jpg',
  genre: 'Crime',
  id: 940002,
  poster: 'pp_p_sneaky.jpg',
  seasons: 3,
  title: 'Sneaky Pete',
  year: '2015',
});

const BILLIONS = series({
  backdrop: 'st_bd_billions.jpg',
  genre: 'Drama',
  id: 940003,
  logo: 'st_logo_billions.png',
  poster: 'st_p_billions.jpg',
  seasons: 8,
  title: 'Billions',
  year: '2016',
});

const YOUR_HONOR = series({
  backdrop: 'st_bd_pitt.jpg',
  genre: 'Drama',
  id: 940004,
  poster: 'pp_p_yh.jpg',
  seasons: 2,
  title: 'Your Honor',
  year: '2020',
});

const THE_BEAR = series({
  backdrop: 'ep_bear_bd.jpg',
  genre: 'Drama',
  id: 940005,
  logo: 'ep_bear_logo.png',
  poster: 'st_p_bear.jpg',
  seasons: 5,
  title: 'The Bear',
  year: '2022',
});

const FAIRWEATHER = series({
  backdrop: 'st_bd_barry.jpg',
  genre: 'Crime',
  id: 940006,
  poster: 'st_p_barry.jpg',
  title: 'The Extraordinary Misadventures of the Fairweather Detective Agency',
  year: '2026',
});

const NEW_THIS_WEEK_ITEMS: ReadonlyArray<NewRelease> = [
  release(LIFES_STILL_UNFAIR, {
    episodes: { out: 4, total: 4 },
    network: 'Disney+',
  }),
  release(SNEAKY_PETE, { network: 'Prime Video', seasonNumber: 3 }),
  release(TRENDING[0]!, { network: 'Apple TV', seasonNumber: 2 }),
  release(BILLIONS, { network: 'Paramount+', seasonNumber: 8 }),
  release(FAIRWEATHER, {
    episodes: { out: 2, total: 8 },
    network: 'Paramount+',
  }),
  release(THE_BEAR, { network: 'Hulu', seasonNumber: 5 }),
  release(YOUR_HONOR),
];

export const NEW_THIS_WEEK_ROUTES: Readonly<Record<string, StubRoute>> = {
  '/home/new-this-week': (url) =>
    ok({
      date: url.searchParams.get('date') ?? FIXTURE_TODAY,
      items: NEW_THIS_WEEK_ITEMS,
    } satisfies NewThisWeek),
};
