import 'server-only';

import { isUnavailable } from '@/lib/cache/unavailable';
import { getLandingCount } from '@/lib/discover/data/landingCount';
import {
  DECADE_COPY,
  decadeEnd,
  decadeYears,
} from '@/lib/discover/decade/decadeCopy';
import { decadeOf, decadeRows } from '@/lib/discover/decade/loaders';
import { decadeLook } from '@/lib/discover/decade/look';

import { AppNotFound } from '../../appRoute';
import { countText, landingHero, metaItems, rowSection } from '../landingParts';
import { settled } from '../parts';
import type { LandingParts } from './types';

/** Missed by most is the second of the page's rows: the landscape's first */
const MISSED_ROW = 1;

/**
 * `/decade/{slug}` (`DecadeHero`, `DecadeSections`): the years, the count
 * and Missed by most. The landscape (the treemap) is the web's own drawing
 * and is left out, with the hero's "By votes" that describes it; Missed by
 * most still never repeats one of its series.
 */
export async function decadeLanding(slug: string): Promise<LandingParts> {
  const decade = decadeOf(slug);
  if (!decade) {
    throw new AppNotFound();
  }
  const [count, look, missed] = await Promise.all([
    settled(getLandingCount('decade', slug)),
    decadeLook(slug),
    rowSection(decadeRows(slug), MISSED_ROW, {
      icon: 'eye',
      id: 'missed',
      subtitle: DECADE_COPY.missedSubtitle,
      title: DECADE_COPY.missed,
    }),
  ]);
  return {
    degraded: isUnavailable(count),
    end: decadeEnd(decade),
    ground: look.ground,
    hero: landingHero('decade', {
      meta: metaItems(
        ['calendar', decadeYears(decade)],
        ['season', countText(count)],
      ),
      title: decade.label,
    }),
    sections: [missed],
  };
}
