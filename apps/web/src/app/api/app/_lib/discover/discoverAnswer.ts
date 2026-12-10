import 'server-only';

import { DURATION_TILES, hasEnoughPosters } from '@tvseri.es/constants';
import type { AppDiscover, AppIcon } from '@tvseri.es/schemas';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { type GoDeeperView, getGoDeeper } from '@/lib/discover/data/goDeeper';
import { getNetworkDetails } from '@/lib/discover/data/network';
import {
  DECADE_AXIS,
  DECADE_ERAS,
  DECADE_NEWEST,
  DECADE_NOW,
  DURATION_CELLS,
  DURATION_ENDED,
  decadeWidth,
  genreMasonry,
} from '@/lib/discover/hub/hubLayout';
import { withYear } from '@/lib/discover/hub/hubShow';
import {
  getDecadeHubTiles,
  getDurationHubTiles,
  getNetworkHubTiles,
  getThemeHubTiles,
  getWhereHubTiles,
} from '@/lib/discover/hub/loaders';
import type { MasonryRows } from '@/lib/discover/hub/masonry';
import { getAllTimeFavourites, getGenreCounts } from '@/lib/discover/hub/rows';
import {
  DISCOVER_HUB_SUBTITLE,
  DISCOVER_PAGE_TITLE,
  DISCOVER_SECTIONS,
  ESSENTIALS_KICKER,
  essentialsAll,
  essentialsAllNamed,
  GO_DEEPER_KIND,
  goDeeperKicker,
  goDeeperOpen,
  WHERE_HALVES,
} from '@/lib/discover/hubCopy';
import { updatedLine } from '@/lib/discover/hubFormat';
import type { DurationHubTile, HubTileView } from '@/lib/discover/hubTileModel';
import { regionFromParam } from '@/lib/geo';
import { regionLine } from '@/lib/region/regionLine';
import landingPath from '@/lib/routing/landingPath';

import { degradedIf } from '../appRoute';
import {
  appShow,
  appTile,
  missesACount,
  networkWordmark,
  settled,
} from './parts';
import { landingTarget } from './targets';
import type {
  AppGoDeeperCard,
  AppHubEssentials,
  AppHubSection,
  AppHubWhereHalf,
} from './types';

type Kind = AppHubSection['kind'];

/** A section's name and line; every payload null but its own */
const section = (
  parts: Pick<AppHubSection, 'id' | 'kind' | 'title'> & Partial<AppHubSection>,
): AppHubSection => ({
  cards: null,
  decade: null,
  description: { phone: '', wide: '' },
  descriptionIcon: null,
  duration: null,
  failed: false,
  genre: null,
  network: null,
  shows: null,
  tiles: null,
  where: null,
  ...parts,
});

/** A line the web words once, for every width */
const once = (line: string) => ({ phone: line, wide: line });

/**
 * A section's place when its read failed: its name and line, its payload
 * empty (a list's []; an object's null)
 */
const failed = (head: AppHubSection): AppHubSection => ({
  ...head,
  ...EMPTY[head.kind],
  failed: true,
});

const EMPTY: Readonly<Record<Kind, Partial<AppHubSection>>> = {
  decade: {},
  duration: { duration: [] },
  favourites: { shows: [] },
  genre: {},
  'go-deeper': { cards: [] },
  network: {},
  theme: { tiles: [] },
  where: { where: [] },
};

function durationSection(
  tiles: ReadonlyArray<DurationHubTile> | Unavailable,
): AppHubSection {
  const copy = DISCOVER_SECTIONS.duration;
  const head = section({
    description: { phone: copy.phone, wide: copy.desktop },
    id: copy.id,
    kind: 'duration',
    title: copy.title,
  });
  if (isUnavailable(tiles)) {
    return failed(head);
  }
  // the lengths in the buckets' order, the ended series after them
  const ordered = [
    ...tiles.filter((tile) => tile.bucket !== DURATION_ENDED),
    ...tiles.filter((tile) => tile.bucket === DURATION_ENDED),
  ];
  return {
    ...head,
    duration: ordered.map((tile) => ({
      apart: tile.bucket === DURATION_ENDED,
      grow: DURATION_CELLS[tile.bucket].grow,
      range: DURATION_TILES[tile.bucket].range,
      tile: appTile(tile),
      width: DURATION_CELLS[tile.bucket].width,
    })),
  };
}

async function favouritesSection(): Promise<AppHubSection | null> {
  const { description, id, title } = DISCOVER_SECTIONS.allTimeFavourites;
  const head = section({
    description: once(description),
    descriptionIcon: 'rule',
    id,
    kind: 'favourites',
    title,
  });
  const shows = await settled(getAllTimeFavourites());
  if (isUnavailable(shows)) {
    return failed(head);
  }
  // in rank order (1..N); under three posters the row steps aside (`rankedShows`)
  return shows.length > 0 ? { ...head, shows: shows.map(appShow) } : null;
}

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

function goDeeperSection(
  goDeeper: GoDeeperView | Unavailable,
): AppHubSection | null {
  const { description, id, title } = DISCOVER_SECTIONS.goDeeper;
  const head = section({
    description: once(description),
    descriptionIcon: 'rule',
    id,
    kind: 'go-deeper',
    title,
  });
  if (isUnavailable(goDeeper)) {
    return failed(head);
  }
  return goDeeper.cards.length > 0
    ? { ...head, cards: goDeeper.cards.map(goDeeperCard) }
    : null;
}

/** Decade's doors oldest first, the reading order (a phone opens at now) */
function decadeSection(
  tiles: ReadonlyArray<HubTileView> | Unavailable,
): AppHubSection {
  const copy = DISCOVER_SECTIONS.decade;
  const head = section({
    description: { phone: copy.phone, wide: copy.desktop },
    id: copy.id,
    kind: 'decade',
    title: copy.title,
  });
  if (isUnavailable(tiles)) {
    return failed(head);
  }
  return {
    ...head,
    decade: {
      axis: [...DECADE_AXIS],
      cells: [...tiles].reverse().map((tile) => ({
        big: tile.name === DECADE_NEWEST,
        era: DECADE_ERAS[tile.name] ?? '',
        tile: appTile(tile),
        width: decadeWidth(tile.name),
      })),
      now: DECADE_NOW,
    },
  };
}

const HALF_ICON = {
  country: 'globe',
  language: 'language',
} as const satisfies Record<keyof typeof WHERE_HALVES, AppIcon>;

/** A half's doors, and its last tile, the "All" page, apart */
const whereHalf = (
  half: keyof typeof WHERE_HALVES,
  tiles: ReadonlyArray<HubTileView>,
): AppHubWhereHalf => {
  const last = tiles.at(-1);
  return {
    all: {
      label: last?.name ?? '',
      target: landingTarget(last?.href ?? `/${half}`),
    },
    icon: HALF_ICON[half],
    tiles: tiles.slice(0, -1).map(appTile),
    title: WHERE_HALVES[half],
  };
};

function whereSection(
  tiles: Awaited<ReturnType<typeof getWhereHubTiles>> | Unavailable,
): AppHubSection {
  const copy = DISCOVER_SECTIONS.countryAndLanguage;
  const head = section({
    description: once(copy.description),
    id: copy.id,
    kind: 'where',
    title: copy.title,
  });
  if (isUnavailable(tiles)) {
    return failed(head);
  }
  return {
    ...head,
    where: [
      whereHalf('country', tiles.country),
      whereHalf('language', tiles.language),
    ],
  };
}

type Built<T> = Readonly<{ value: T; degraded: boolean }>;

/**
 * Today's network Essentials (`EssentialsCard`): none under three posters;
 * without its logo read, the name stands in (the answer lives shorter)
 */
async function essentialsOf(
  goDeeper: GoDeeperView | Unavailable,
): Promise<Built<AppHubEssentials | null>> {
  if (isUnavailable(goDeeper)) {
    return { degraded: true, value: null };
  }
  const { essentials } = goDeeper;
  if (!hasEnoughPosters(essentials.items.length)) {
    return { degraded: false, value: null };
  }
  const { network, total } = essentials;
  const details = await settled(getNetworkDetails(network.id));
  return {
    degraded: isUnavailable(details),
    value: {
      all: essentialsAllNamed(total, network.name),
      kicker: ESSENTIALS_KICKER,
      logo: networkWordmark(isUnavailable(details) ? null : details),
      name: network.name,
      pill: essentialsAll(total),
      shows: essentials.items.map((show) => appShow(withYear(show))),
      target: { kind: 'network', slug: network.slug },
      title: DISCOVER_SECTIONS.essentials.title,
    },
  };
}

function networkSection(
  tiles: ReadonlyArray<HubTileView> | Unavailable,
  essentials: AppHubEssentials | null,
  essentialsFailed: boolean,
): AppHubSection {
  const copy = DISCOVER_SECTIONS.network;
  const head = section({
    description: once(copy.description),
    id: copy.id,
    kind: 'network',
    title: copy.title,
  });
  if (isUnavailable(tiles)) {
    return failed(head);
  }
  // the last tile is "All networks": a tile from 768, the header's "All" on a phone
  const more = tiles.at(-1);
  return {
    ...head,
    network: {
      all: { label: copy.actionLabel, target: landingTarget('/network') },
      essentials,
      essentialsFailed,
      more: more ? appTile(more) : null,
      tiles: tiles.slice(0, -1).map(appTile),
    },
  };
}

function themeSection(
  tiles: ReadonlyArray<HubTileView> | Unavailable,
): AppHubSection {
  const copy = DISCOVER_SECTIONS.theme;
  const head = section({
    description: once(copy.description),
    id: copy.id,
    kind: 'theme',
    title: copy.title,
  });
  return isUnavailable(tiles)
    ? failed(head)
    : { ...head, tiles: tiles.map(appTile) };
}

const masonryRows = (rows: MasonryRows) =>
  rows.map((row) =>
    row.map((tile) => ({ min: tile.min, slug: tile.key, weight: tile.width })),
  );

/**
 * The genres as the web packs them; without their counts every genre
 * weighs the same and its tile keeps its name (`GenreMasonry`)
 */
async function genreSection(): Promise<Built<AppHubSection>> {
  const copy = DISCOVER_SECTIONS.genre;
  const found = await settled(getGenreCounts());
  const { desktop, items, phone } = genreMasonry(
    isUnavailable(found) ? null : found,
  );
  const tiles: ReadonlyArray<HubTileView> = items.map((item) => ({
    href: landingPath('genre', item.key),
    line: item.meta,
    lineGlyph: 'layers',
    look: { kind: 'calm' },
    name: item.label,
  }));
  return {
    degraded: missesACount(tiles),
    value: section({
      // from 768 the web's line is the note beside the name
      description: { phone: copy.phone, wide: '' },
      genre: {
        note: copy.desktopNote,
        rows: { phone: masonryRows(phone), wide: masonryRows(desktop) },
        tiles: tiles.map(appTile),
      },
      id: copy.id,
      kind: 'genre',
      title: copy.title,
    }),
  };
}

/**
 * Discover as the web's hub draws it (`discover/page.tsx`), in its order:
 * the name, its line, the region's line and the day the rows were picked,
 * then Duration, the all-time favourites, Go deeper, Decade, Country and
 * language, Network (today's Essentials first), Theme and Genre. Each part
 * reads on its own and fails on its own; any gap (a failed part, a count or
 * a logo that couldn't be read) keeps the answer only the outage life
 * (`degradedIf`). `region` is the app's (`?region=`, the device's), as the
 * series page's.
 */
export async function discoverAnswer(
  region: string | null,
): Promise<AppDiscover> {
  const [duration, decade, where, network, theme, goDeeper, favourites, genre] =
    await Promise.all([
      settled(getDurationHubTiles()),
      settled(getDecadeHubTiles()),
      settled(getWhereHubTiles()),
      settled(getNetworkHubTiles()),
      settled(getThemeHubTiles()),
      settled(getGoDeeper()),
      favouritesSection(),
      genreSection(),
    ]);
  const essentials = await essentialsOf(goDeeper);
  const sections = [
    durationSection(duration),
    favourites,
    goDeeperSection(goDeeper),
    decadeSection(decade),
    whereSection(where),
    networkSection(
      network,
      essentials.value,
      isUnavailable(goDeeper) && !isUnavailable(network),
    ),
    themeSection(theme),
    genre.value,
  ].filter((part) => part !== null);
  const counted = [duration, decade, network, theme].flatMap((tiles) =>
    isUnavailable(tiles) ? [] : [tiles],
  );
  const missing =
    missesACount(counted.flat()) ||
    genre.degraded ||
    (!isUnavailable(where) &&
      missesACount([...where.country, ...where.language]));
  return degradedIf(
    {
      region: regionLine(regionFromParam(region)),
      sections,
      subtitle: DISCOVER_HUB_SUBTITLE,
      title: DISCOVER_PAGE_TITLE,
      updated: isUnavailable(goDeeper) ? '' : updatedLine(goDeeper.date),
    },
    missing || essentials.degraded || sections.some((part) => part.failed),
  );
}
