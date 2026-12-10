import 'server-only';

import { hasEnoughPosters } from '@tvseri.es/constants';

import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { getLandingCount } from '@/lib/discover/data/landingCount';
import {
  DECADE_COPY,
  decadeEnd,
  decadeYears,
} from '@/lib/discover/decade/decadeCopy';
import type { LandscapeShow } from '@/lib/discover/decade/landscape';
import {
  decadeOf,
  decadeRows,
  getLandscape,
} from '@/lib/discover/decade/loaders';
import { decadeLook } from '@/lib/discover/decade/look';

import { AppNotFound } from '../../appRoute';
import {
  countText,
  failedSection,
  landingHero,
  landingMeta,
  landingSection,
  metaItems,
  perWidth,
  rowSection,
  wideOnly,
} from '../landingParts';
import { settled } from '../parts';
import type { AppLandscapeItem } from '../types';
import type { LandingParts } from './types';

/** Missed by most is the second of the page's rows: the landscape's first */
const MISSED_ROW = 1;

const LANDSCAPE_HEADING = { id: 'landscape', title: DECADE_COPY.landscape };

const landscapeItem = (show: LandscapeShow): AppLandscapeItem => ({
  backdrop: show.backdrop ?? '',
  bar: show.bar,
  cell: {
    height: show.cell.height,
    left: show.cell.left,
    top: show.cell.top,
    votesLine: show.cell.votesLine,
    width: show.cell.width,
  },
  id: show.id,
  kicker: show.kicker,
  // the card's facts (`DecadeCardText`)
  meta: metaItems(
    ['calendar', show.year],
    ['variantTv', show.network],
    ['season', show.length],
  ),
  reason: show.reason,
  seasons: show.length ?? '',
  title: show.title,
  votes: show.votes,
});

/**
 * The landscape (`DecadeLandscapeBlock`): the most-voted series laid out
 * on the server, left out under three, failed while it can't be read
 */
function landscapeSection(shows: ReadonlyArray<LandscapeShow> | Unavailable) {
  if (isUnavailable(shows)) {
    return failedSection('landscape', LANDSCAPE_HEADING);
  }
  return hasEnoughPosters(shows.length)
    ? landingSection('landscape', LANDSCAPE_HEADING, {
        landscape: shows.map(landscapeItem),
      })
    : null;
}

/**
 * `/decade/{slug}` (`DecadeHero`, `DecadeSections`): the years, the count,
 * how the map is sized, the landscape and Missed by most, which never
 * repeats one of its series
 */
export async function decadeLanding(slug: string): Promise<LandingParts> {
  const decade = decadeOf(slug);
  if (!decade) {
    throw new AppNotFound();
  }
  const [count, look, landscape, missed] = await Promise.all([
    settled(getLandingCount('decade', slug)),
    decadeLook(slug),
    settled(getLandscape(slug)),
    rowSection(decadeRows(slug), MISSED_ROW, {
      icon: 'eye',
      id: 'missed',
      subtitle: DECADE_COPY.missedSubtitle,
      title: DECADE_COPY.missed,
    }),
  ]);
  return {
    degraded: isUnavailable(count),
    end: perWidth(decadeEnd(decade)),
    ground: look.ground,
    hero: landingHero('decade', {
      meta: landingMeta(
        ['calendar', decadeYears(decade)],
        ['season', wideOnly(countText(count))],
        ['user', perWidth(DECADE_COPY.sizedBy.wide, DECADE_COPY.sizedBy.phone)],
      ),
      title: decade.label,
    }),
    sections: [landscapeSection(landscape), missed],
  };
}
