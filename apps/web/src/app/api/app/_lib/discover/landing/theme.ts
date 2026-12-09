import 'server-only';

import { themeBySlug } from '@tvseri.es/constants';

import { getLandingFacts } from '@/app/(site)/_discover/data/facts';
import { themeLook } from '@/app/(site)/theme/_data/look';
import {
  getThemeSpotlight,
  THEME_ROW,
  themeNextTabs,
  themeRows,
} from '@/app/(site)/theme/_data/rows';
import { isUnavailable } from '@/lib/cache/unavailable';
import {
  formatSeasons,
  formatShows,
  keywordLabel,
} from '@/lib/discover/format';
import {
  mostlyLine,
  THEME_COPY,
  themeTitles,
} from '@/lib/discover/theme/themeCopy';

import { AppNotFound } from '../../appRoute';
import {
  keptStartSection,
  landingHero,
  landingSpotlight,
  metaItems,
  rowSection,
  switchSection,
} from '../landingParts';
import { settled } from '../parts';
import type { LandingParts } from './types';

/** The Start here tile (`ThemeSpotlight`); null for a theme with no rated series */
async function themeSpotlight(slug: string) {
  const spot = await settled(getThemeSpotlight(slug));
  if (isUnavailable(spot) || !spot) {
    return spot;
  }
  const seasons =
    spot.seasons === null
      ? null
      : formatSeasons(spot.seasons, spot.episodes ?? 0);
  return landingSpotlight({
    backdrop: spot.show.backdrop,
    id: spot.show.id,
    kicker: THEME_COPY.spotlightKicker,
    logo: spot.show.logo,
    meta: metaItems(
      ['calendar', spot.year],
      ['season', seasons],
      ['tag', spot.genre],
    ),
    reason: spot.reason,
    title: spot.show.title,
  });
}

/**
 * `/theme/{slug}` (`ThemeHero`, `ThemeSections`): the hero with its Start
 * here tile, Where to start, the best, Next door. 404 where the page calls
 * `notFound()`: no such theme, or no facts for it.
 */
export async function themeLanding(slug: string): Promise<LandingParts> {
  const theme = themeBySlug(slug);
  if (!theme) {
    throw new AppNotFound();
  }
  const facts = await settled(getLandingFacts('theme', slug));
  if (!isUnavailable(facts) && facts?.type !== 'theme') {
    throw new AppNotFound();
  }
  const titles = themeTitles(slug, theme.name);
  const rows = themeRows(slug);
  const nextTabs = await settled(themeNextTabs(slug));
  const [look, spotlight, start, best, next] = await Promise.all([
    themeLook(slug),
    themeSpotlight(slug),
    keptStartSection('theme', slug, rows, THEME_ROW.start),
    rowSection(rows, THEME_ROW.best, {
      icon: 'star',
      id: 'best',
      subtitle: THEME_COPY.bestSubtitle,
      title: titles.best,
    }),
    switchSection(
      rows,
      THEME_ROW.next,
      { id: 'next', title: titles.next },
      THEME_COPY.nextSwitch,
      isUnavailable(nextTabs)
        ? nextTabs
        : nextTabs.map((tab) => ({
            key: tab.key,
            label: keywordLabel(tab.name),
          })),
    ),
  ]);
  const known = isUnavailable(facts) ? null : facts;
  const chips = (known?.oftenTaggedWith ?? []).map((chip) => ({
    label: keywordLabel(chip.name),
    target: { kind: 'theme', slug: chip.slug } as const,
  }));
  return {
    degraded: known === null || isUnavailable(spotlight),
    end: titles.end,
    ground: look.ground,
    hero: landingHero('theme', {
      chips,
      // the heading goes with its chips (`LandingChips`)
      chipsHeading: chips.length > 0 ? THEME_COPY.chipsHeading : '',
      meta: metaItems(
        ['tag', THEME_COPY.kind],
        ['season', known ? formatShows(known.count) : null],
        ['variantFilmStrip', known ? mostlyLine(known) : null],
      ),
      spotlight: isUnavailable(spotlight) ? null : spotlight,
      title: theme.name,
    }),
    sections: [start, best, next],
  };
}
