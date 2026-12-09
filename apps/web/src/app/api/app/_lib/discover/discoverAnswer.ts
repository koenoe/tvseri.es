import 'server-only';

import { hasEnoughPosters } from '@tvseri.es/constants';
import type { AppDiscover } from '@tvseri.es/schemas';

import {
  type GoDeeperView,
  getGoDeeper,
} from '@/app/(site)/_discover/data/goDeeper';
import {
  DEFAULT_LOGO_RATIO,
  getNetworkDetails,
} from '@/app/(site)/_discover/data/network';
import { withYear } from '@/app/(site)/discover/_data/hubShow';
import {
  getDecadeHubTiles,
  getDurationHubTiles,
  getNetworkHubTiles,
  getThemeHubTiles,
  getWhereHubTiles,
} from '@/app/(site)/discover/_data/loaders';
import {
  getAllTimeFavourites,
  getGenreCounts,
} from '@/app/(site)/discover/_data/rows';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import {
  DISCOVER_HUB_SUBTITLE,
  DISCOVER_PAGE_TITLE,
  DISCOVER_SECTIONS,
  essentialsAll,
  GO_DEEPER_KIND,
  goDeeperKicker,
  goDeeperOpen,
  WHERE_HALVES,
} from '@/lib/discover/hubCopy';
import { countLine, type HubTileView } from '@/lib/discover/hubTileModel';
import { GENRE_TILES } from '@/lib/discover/hubTiles';
import landingPath from '@/lib/routing/landingPath';

import { degradedIf } from '../appRoute';
import { appShow, appTile, missesACount, settled } from './parts';
import type {
  AppDiscoverLens,
  AppDiscoverSection,
  AppGoDeeperCard,
} from './types';

type Lens = AppDiscoverLens['id'];

/** A lens, or its failed place when its read failed */
const lens = (
  id: Lens,
  title: string,
  description: string,
  tiles: ReadonlyArray<HubTileView> | Unavailable,
): AppDiscoverLens => ({
  description,
  failed: isUnavailable(tiles),
  id,
  tiles: isUnavailable(tiles) ? [] : tiles.map(appTile),
  title,
});

const section = (
  parts: Pick<AppDiscoverSection, 'id' | 'kind' | 'title'> &
    Partial<AppDiscoverSection>,
): AppDiscoverSection => ({
  cards: [],
  essentials: null,
  failed: false,
  shows: [],
  subtitle: '',
  tiles: [],
  ...parts,
});

/** A Go deeper card draws three of its series (`GoDeeperCard`) */
const CARD_SHOWS = 3;

const goDeeperCard = (
  card: GoDeeperView['cards'][number],
): AppGoDeeperCard => ({
  from: card.from.title,
  kicker: goDeeperKicker(card.from.rank),
  kindLabel: GO_DEEPER_KIND[card.kind],
  open: goDeeperOpen(card.to.name, card.total),
  shows: card.items.slice(0, CARD_SHOWS).map((show) => appShow(withYear(show))),
  // a creator's card opens a person page, which the app doesn't have
  target:
    card.kind === 'creator' ? null : { kind: card.kind, slug: card.to.slug },
  to: card.to.name,
  why: card.why,
});

type Built = Readonly<{
  section: AppDiscoverSection | null;
  degraded: boolean;
}>;

/**
 * Today's network Essentials (`EssentialsCard`): none under three posters;
 * without its logo read, the name stands in (the answer lives shorter)
 */
async function essentialsSection(
  goDeeper: GoDeeperView | Unavailable,
): Promise<Built> {
  const { id, title } = DISCOVER_SECTIONS.essentials;
  if (isUnavailable(goDeeper)) {
    return {
      degraded: true,
      section: section({ failed: true, id, kind: 'essentials', title }),
    };
  }
  const { essentials } = goDeeper;
  if (!hasEnoughPosters(essentials.items.length)) {
    return { degraded: false, section: null };
  }
  const { network } = essentials;
  const details = await settled(getNetworkDetails(network.id));
  const logo =
    !isUnavailable(details) && details?.logo
      ? {
          ratio: details.logoRatio ?? DEFAULT_LOGO_RATIO,
          silhouette: details.logoSilhouette,
          src: details.logo,
        }
      : null;
  return {
    degraded: isUnavailable(details),
    section: section({
      essentials: {
        all: essentialsAll(essentials.total),
        logo,
        name: network.name,
        target: { kind: 'network', slug: network.slug },
      },
      id,
      kind: 'essentials',
      shows: essentials.items.map((show) => appShow(withYear(show))),
      title,
    }),
  };
}

function goDeeperSection(
  goDeeper: GoDeeperView | Unavailable,
): AppDiscoverSection | null {
  const { description, id, title } = DISCOVER_SECTIONS.goDeeper;
  const parts = {
    id,
    kind: 'go-deeper',
    subtitle: description,
    title,
  } as const;
  if (isUnavailable(goDeeper)) {
    return section({ ...parts, failed: true });
  }
  return goDeeper.cards.length > 0
    ? section({ ...parts, cards: goDeeper.cards.map(goDeeperCard) })
    : null;
}

async function favouritesSection(): Promise<AppDiscoverSection | null> {
  const { description, id, title } = DISCOVER_SECTIONS.allTimeFavourites;
  const parts = {
    id,
    kind: 'favourites',
    subtitle: description,
    title,
  } as const;
  const shows = await settled(getAllTimeFavourites());
  if (isUnavailable(shows)) {
    return section({ ...parts, failed: true });
  }
  // in rank order; under three posters the row steps aside (`rankedShows`)
  return shows.length > 0
    ? section({ ...parts, shows: shows.map(appShow) })
    : null;
}

/** Every genre opens its landing; without its count a tile keeps its name */
async function genreTiles(): Promise<ReadonlyArray<HubTileView>> {
  const found = await settled(getGenreCounts());
  const counts = isUnavailable(found) ? null : found;
  return GENRE_TILES.map((genre) => ({
    href: landingPath('genre', genre.slug),
    line: countLine(counts?.[genre.slug]),
    lineGlyph: 'layers',
    look: { kind: 'calm' },
    name: genre.name,
  }));
}

/**
 * Discover as the web's hub draws it: its six lenses (Country and Language,
 * one section on the web, as a lens each), then Essentials, the all-time
 * favourites, Go deeper and the genres. Each part reads on its own and
 * fails on its own; any gap (a failed part, a count or a logo that
 * couldn't be read) keeps the answer only the outage life (`degradedIf`).
 */
export async function discoverAnswer(): Promise<AppDiscover> {
  const [duration, decade, where, network, theme, goDeeper, favourites, genre] =
    await Promise.all([
      settled(getDurationHubTiles()),
      settled(getDecadeHubTiles()),
      settled(getWhereHubTiles()),
      settled(getNetworkHubTiles()),
      settled(getThemeHubTiles()),
      settled(getGoDeeper()),
      favouritesSection(),
      genreTiles(),
    ]);
  const copy = DISCOVER_SECTIONS;
  const pair = copy.countryAndLanguage.description;
  const lenses = [
    lens('duration', copy.duration.title, copy.duration.phone, duration),
    lens('decade', copy.decade.title, copy.decade.phone, decade),
    lens(
      'country',
      WHERE_HALVES.country,
      pair,
      isUnavailable(where) ? where : where.country,
    ),
    lens(
      'language',
      WHERE_HALVES.language,
      pair,
      isUnavailable(where) ? where : where.language,
    ),
    lens('network', copy.network.title, copy.network.description, network),
    lens('theme', copy.theme.title, copy.theme.description, theme),
  ];
  const essentials = await essentialsSection(goDeeper);
  const sections = [
    essentials.section,
    favourites,
    goDeeperSection(goDeeper),
    section({
      id: copy.genre.id,
      kind: 'genre',
      subtitle: copy.genre.phone,
      tiles: genre.map(appTile),
      title: copy.genre.title,
    }),
  ].filter((part) => part !== null);
  const counted = [duration, decade, network, theme, genre].flatMap((tiles) =>
    isUnavailable(tiles) ? [] : [tiles],
  );
  const missing =
    missesACount(counted.flat()) ||
    (!isUnavailable(where) &&
      missesACount([...where.country, ...where.language]));
  return degradedIf(
    {
      lenses,
      sections,
      subtitle: DISCOVER_HUB_SUBTITLE,
      title: DISCOVER_PAGE_TITLE,
    },
    missing ||
      essentials.degraded ||
      lenses.some((part) => part.failed) ||
      sections.some((part) => part.failed),
  );
}
