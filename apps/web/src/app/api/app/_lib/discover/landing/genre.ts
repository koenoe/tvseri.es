import 'server-only';

import { genreLine } from '@tvseri.es/constants';

import { getLandingFacts } from '@/app/(site)/_discover/data/facts';
import { genreLook } from '@/app/(site)/genre/_data/look';
import {
  GENRE_ROW,
  genreKindTabs,
  genreRows,
  getBestInGenre,
} from '@/app/(site)/genre/_data/rows';
import { isUnavailable } from '@/lib/cache/unavailable';
import { formatShows, keywordLabel } from '@/lib/discover/format';
import { bestTitle } from '@/lib/discover/genre/bestTitle';
import {
  GENRE_COPY,
  genreLower,
  genreTitles,
} from '@/lib/discover/genre/genreCopy';
import { genreFacts, oftenWith } from '@/lib/discover/genre/genreHero';
import { genreNameBySlug } from '@/lib/discover/genreNames';

import { AppNotFound } from '../../appRoute';
import {
  keptStartSection,
  landingHero,
  metaItems,
  rankedSection,
  rowSection,
  switchSection,
} from '../landingParts';
import { settled } from '../parts';
import type { LandingParts } from './types';

/**
 * `/genre/{slug}` (`GenreHero`, `GenreSections`): the title-led hero,
 * Trending, Where to start, the kinds' switch, New in, The 50 best. 404
 * where the page calls `notFound()`: no such genre, or no facts for it.
 */
export async function genreLanding(slug: string): Promise<LandingParts> {
  const name = genreNameBySlug(slug);
  if (!name) {
    throw new AppNotFound();
  }
  const facts = await settled(getLandingFacts('genre', slug));
  if (!isUnavailable(facts) && facts?.type !== 'genre') {
    throw new AppNotFound();
  }
  const lower = genreLower(name);
  const titles = genreTitles(name);
  const rows = genreRows(slug);
  const kindTabs = await settled(genreKindTabs(slug));
  const [look, trending, start, kind, fresh, best] = await Promise.all([
    genreLook(slug),
    rowSection(rows, GENRE_ROW.trending, {
      icon: 'trending',
      id: 'trending',
      subtitle: GENRE_COPY.trendingSubtitle,
      title: titles.trending,
    }),
    keptStartSection('genre', slug, rows, GENRE_ROW.start),
    switchSection(
      rows,
      GENRE_ROW.kind,
      { id: 'kind', title: titles.kind },
      titles.kindSwitch,
      isUnavailable(kindTabs)
        ? kindTabs
        : kindTabs.map((tab) => ({
            key: tab.key,
            label: keywordLabel(tab.name),
          })),
    ),
    rowSection(rows, GENRE_ROW.fresh, {
      icon: 'calendar',
      id: 'fresh',
      subtitle: GENRE_COPY.freshSubtitle,
      title: titles.fresh,
    }),
    settled(getBestInGenre(slug)),
  ]);
  const ranked = rankedSection(best, {
    icon: 'star',
    id: 'best',
    subtitle: GENRE_COPY.bestSubtitle,
    title: bestTitle(lower, isUnavailable(best) ? 50 : best.length),
  });
  const known = isUnavailable(facts) ? null : facts;
  const often = known ? oftenWith(known) : null;
  return {
    degraded: known === null,
    end: titles.end,
    ground: look.ground,
    hero: landingHero('genre', {
      chips: (known?.subGenres ?? []).map((chip) => ({
        label: keywordLabel(chip.name),
        target: { kind: 'theme', slug: chip.slug },
      })),
      facts: known ? [...genreFacts(known)] : [],
      line: genreLine(slug),
      meta: metaItems(
        ['season', known ? formatShows(known.count) : null],
        ['tag', often?.phone],
      ),
      title: name,
    }),
    sections: [trending, start, kind, fresh, ranked],
  };
}
