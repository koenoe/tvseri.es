import type { WhatsOnChannel } from '@tvseri.es/schemas';

import { FIXTURE_TODAY, img, series } from './base.ts';
import { ok, type StubRoute } from './routes.ts';

type Show = Parameters<typeof series>[0];

const channel = (
  network: WhatsOnChannel['network'],
  show: Show,
  /** The network's next one, as the API sends it: most are drawn above */
  other?: Show,
): WhatsOnChannel => ({
  network,
  others: other ? [series(other)] : [],
  series: series(show),
});

/**
 * What's on's six channels: the sample shows and images. Every channel has a
 * series no other row on Home draws, so the remote always has six
 */
const WHATS_ON: ReadonlyArray<WhatsOnChannel> = [
  channel(
    {
      id: 213,
      logo: img('st_prov_netflix.png'),
      logoKind: 'icon',
      name: 'Netflix',
      wordmark: img('st_wm_netflix.png'),
    },
    {
      backdrop: 'st_bd_blackmirror.jpg',
      genre: 'Sci-Fi & Fantasy',
      id: 42009,
      logo: 'st_logo_blackmirror.png',
      seasons: 7,
      title: 'Black Mirror',
      year: '2011',
    },
    {
      backdrop: 'ds_narcos_bd.jpg',
      genre: 'Crime',
      id: 63351,
      seasons: 3,
      title: 'Narcos',
      year: '2015',
    },
  ),
  channel(
    {
      id: 49,
      logo: img('set_prov_hbomax.png'),
      logoKind: 'icon',
      name: 'HBO',
      wordmark: img('st_wm_hbomax.png'),
    },
    {
      backdrop: 'st_bd_pitt.jpg',
      genre: 'Drama',
      id: 250307,
      logo: 'st_logo_pitt.png',
      seasons: 2,
      title: 'The Pitt',
      year: '2025',
    },
    {
      backdrop: 'ds_mare_bd.jpg',
      genre: 'Crime',
      id: 115004,
      seasons: 1,
      title: 'Mare of Easttown',
      year: '2021',
    },
  ),
  channel(
    {
      id: 2552,
      logo: img('ds_appletv_net.png'),
      logoKind: 'wordmark',
      name: 'Apple TV',
      wordmark: img('ds_appletv_net.png'),
    },
    {
      backdrop: 'ds_pluribus_bd.jpg',
      genre: 'Sci-Fi & Fantasy',
      id: 225171,
      logo: 'ds_pluribus_logo.png',
      seasons: 1,
      title: 'Pluribus',
      year: '2025',
    },
    {
      backdrop: 'ds_tedlasso_bd.jpg',
      genre: 'Comedy',
      id: 97546,
      seasons: 3,
      title: 'Ted Lasso',
      year: '2020',
    },
  ),
  channel(
    {
      id: 4330,
      logo: img('st_prov_paramount.png'),
      logoKind: 'icon',
      name: 'Paramount+',
      wordmark: '',
    },
    {
      backdrop: 'st_bd_mobland.jpg',
      genre: 'Crime',
      id: 247718,
      logo: 'st_logo_mobland.png',
      seasons: 1,
      title: 'MobLand',
      year: '2025',
    },
    {
      backdrop: 'ds_landman_bd.jpg',
      genre: 'Drama',
      id: 157741,
      seasons: 2,
      title: 'Landman',
      year: '2024',
    },
  ),
  channel(
    {
      id: 1024,
      logo: img('st_prov_prime.png'),
      logoKind: 'icon',
      name: 'Prime Video',
      wordmark: img('st_wm_prime.png'),
    },
    {
      backdrop: 'ds_boys_bd.jpg',
      genre: 'Sci-Fi & Fantasy',
      id: 76479,
      seasons: 5,
      title: 'The Boys',
      year: '2019',
    },
  ),
  channel(
    {
      id: 2739,
      logo: img('ep_logo_hulu.png'),
      logoKind: 'wordmark',
      name: 'Disney+',
      wordmark: img('ep_logo_hulu.png'),
    },
    {
      backdrop: 'ep_bear_bd.jpg',
      genre: 'Comedy',
      id: 136315,
      logo: 'ep_bear_logo.png',
      seasons: 4,
      title: 'The Bear',
      year: '2022',
    },
    {
      backdrop: 'ds_onlymurders_bd.jpg',
      genre: 'Comedy',
      id: 107113,
      seasons: 5,
      title: 'Only Murders in the Building',
      year: '2021',
    },
  ),
];

export const WHATS_ON_ROUTES: Readonly<Record<string, StubRoute>> = {
  '/home/whats-on': () => ok({ channels: WHATS_ON, date: FIXTURE_TODAY }),
};
