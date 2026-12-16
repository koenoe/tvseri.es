import type { Overview, WatchingNow } from '@tvseri.es/schemas';

import { heavyOverview, miraOverview } from './heavy.ts';
import { alexOverview, emptyOverview, samOverview } from './overview.ts';
import type { PersonName } from './people.ts';
import { identity } from './shows.ts';
import { kitOverview, raeOverview } from './states.ts';
import { daysAgo } from './time.ts';

/** juno's tracker, as a visitor reads it */
const junoOverview = (): Overview => ({
  ...emptyOverview(),
  upNext: [
    {
      ...identity('haikyu'),
      airDate: '2020-01-10',
      code: 'S03E02',
      episode: 2,
      episodeTitle: 'Guess Monster',
      isLatest: false,
      lastWatchedAt: daysAgo(0, 9),
      lastWatchedCode: 'S03E01',
      nextSeasonTba: false,
      nextToAir: null,
      runtime: 24,
      season: 3,
      seasonFinale: false,
      seasonTotal: 10,
      seasonWatched: 1,
      timeLeftMinutes: 216,
      toWatch: 9,
    },
    {
      ...identity('witchHat'),
      code: 'S01E08',
      episode: 8,
      isLatest: false,
      lastWatchedAt: daysAgo(5),
      lastWatchedCode: 'S01E07',
      nextSeasonTba: false,
      nextToAir: null,
      runtime: 24,
      season: 1,
      seasonFinale: false,
      seasonTotal: 13,
      seasonWatched: 7,
      timeLeftMinutes: 144,
      toWatch: 6,
    },
    {
      ...identity('xmen'),
      code: 'S02E04',
      episode: 4,
      isLatest: false,
      lastWatchedAt: daysAgo(5),
      lastWatchedCode: 'S02E03',
      nextSeasonTba: false,
      nextToAir: null,
      runtime: 35,
      season: 2,
      seasonFinale: false,
      seasonTotal: 10,
      seasonWatched: 3,
      timeLeftMinutes: 245,
      toWatch: 7,
    },
  ],
});

/** Each member's tracker, as a visitor reads it (`/user/:id/overview`) */
export const overviewOf = (name: PersonName): Overview =>
  name === 'alex'
    ? alexOverview()
    : name === 'rae'
      ? raeOverview()
      : name === 'juno'
        ? junoOverview()
        : name === 'sam'
          ? samOverview()
          : name === 'marathonwatcher-2026'
            ? heavyOverview()
            : name === 'mira'
              ? miraOverview()
              : name === 'kit'
                ? kitOverview()
                : emptyOverview();

/**
 * What someone is watching now, as the API answers it: their Up next's first
 * series (`watchingNowOf`), so Circle and the follow lists agree with it
 */
export const watchingOf = (name: PersonName): WatchingNow | null => {
  const head = overviewOf(name).upNext[0];
  return head
    ? { seriesId: head.seriesId, slug: head.slug, title: head.title }
    : null;
};
