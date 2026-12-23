import type { StillsPick } from '@tvseri.es/schemas';

import { FIXTURE_TODAY, img, series } from './base.ts';
import { ok, type StubRoute } from './routes.ts';

/** One season in stills: the same season every day */

const STILL_TITLES = ['Beef', 'Pasta', 'Sundae', 'Honeydew', 'Pop', 'Fishes'];

const STILLS_PICK: StillsPick = {
  season: {
    airDate: '2023-06-22',
    numberOfEpisodes: 10,
    posterImage: img('st_p_bear.jpg'),
    seasonNumber: 2,
  },
  series: series({
    backdrop: 'ep_bear_bd.jpg',
    genre: 'Comedy',
    id: 136315,
    logo: 'ep_bear_logo.png',
    poster: 'st_p_bear.jpg',
    seasons: 4,
    title: 'The Bear',
    year: '2022',
  }),
  stills: STILL_TITLES.map((title, index) => ({
    episodeNumber: index + 1,
    image: img(`ep_s2e${index + 1}.jpg`),
    title,
  })),
};

export const STILLS_ROUTES: Readonly<Record<string, StubRoute>> = {
  '/home/stills': () => ok({ date: FIXTURE_TODAY, picks: [STILLS_PICK] }),
};
