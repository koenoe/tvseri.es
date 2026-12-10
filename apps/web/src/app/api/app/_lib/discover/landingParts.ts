import 'server-only';

import { hasEnoughPosters } from '@tvseri.es/constants';
import type { AppIcon, AppLandingKind } from '@tvseri.es/schemas';
import { formatRuntime } from '@tvseri.es/utils';
import {
  isUnavailable,
  UNAVAILABLE,
  type Unavailable,
} from '@/lib/cache/unavailable';
import {
  getWhereToStart,
  type StartFor,
  type StartPick,
} from '@/lib/discover/data/whereToStart';
import { formatShows, keywordLabel } from '@/lib/discover/format';
import { INDEX_COPY } from '@/lib/discover/indexCopy';
import {
  type PlannedRow,
  visibleShows,
} from '@/lib/discover/landing/neverRepeat';
import {
  keptShows,
  planRow,
  type RowLoader,
} from '@/lib/discover/landing/planRow';
import { keptSlots } from '@/lib/discover/landing/startSlots';
import type { RankedShow, RowShow } from '@/lib/discover/landing/types';
import {
  LANDING_CRUMB,
  START_TITLE,
  type StartKickers,
  startEpisodes,
  startKicker,
} from '@/lib/discover/landingCopy';
import { logoRatioOf } from '@/lib/home/slide';
import { loadSeries } from '@/lib/series/loaders';

import { appShow, settled } from './parts';
import type {
  AppDiscoverShow,
  AppLandingChip,
  AppLandingHero,
  AppLandingSection,
  AppLandingSpotlight,
  AppMetaItem,
  AppRankedItem,
  AppStartPick,
} from './types';

type Kind = AppLandingSection['kind'];

/** A section's heading: its id, title and the subtitle under it */
export type Heading = Readonly<{
  id: string;
  title: string;
  subtitle?: string;
  icon?: AppIcon;
}>;

/** A section with the parts its kind doesn't draw empty */
const landingSection = (
  kind: Kind,
  { icon, id, subtitle, title }: Heading,
  parts: Partial<AppLandingSection> = {},
): AppLandingSection => ({
  failed: false,
  icon: icon ?? null,
  id,
  kind,
  picks: [],
  ranked: [],
  shows: [],
  subtitle: subtitle ?? '',
  switchLabel: '',
  tabs: [],
  title,
  ...parts,
});

/** A section whose read failed: its heading, the app draws the failed state */
export const failedSection = (kind: Kind, heading: Heading) =>
  landingSection(kind, heading, { failed: true });

/** The meta line's items that have words, each with its icon by name */
export const metaItems = (
  ...items: ReadonlyArray<
    readonly [AppIcon, string | number | null | undefined]
  >
): AppMetaItem[] =>
  items.flatMap(([icon, text]) =>
    text === null || text === undefined || text === ''
      ? []
      : [{ icon, text: String(text) }],
  );

type Planned = Awaited<ReturnType<typeof planRow>>;

/** A row's plan, or its failed place for a read that threw (`GuardedSection`) */
const planOf = (
  loaders: ReadonlyArray<RowLoader>,
  index: number,
): Promise<Planned | Unavailable> => settled(planRow(loaders, index));

/**
 * A planned row's shows (or one tab's) as the web's first paint draws them
 * (`LandingShowRow`): every switch above on its first tab. The web
 * re-filters a row below when another tab is pressed; the contract carries
 * one list, so a later tab the app presses may show a series a row below
 * also shows.
 */
const firstPaint = (plan: PlannedRow<RowShow>, tab?: string) =>
  visibleShows(
    plan.kind === 'shows' ? plan.shows : (plan.tabs[tab ?? ''] ?? []),
    plan.drops,
    {},
    plan.limit,
  ).map(appShow);

/**
 * A poster row (`LandingRow`) as the web plans it (`planRow`): left out
 * under three posters after the rows above, failed when its read failed
 */
export async function rowSection(
  loaders: ReadonlyArray<RowLoader>,
  index: number,
  heading: Heading,
): Promise<AppLandingSection | null> {
  const plan = await planOf(loaders, index);
  if (isUnavailable(plan)) {
    return failedSection('row', heading);
  }
  const shows = firstPaint(plan);
  return hasEnoughPosters(shows.length)
    ? landingSection('row', heading, { shows })
    : null;
}

export type SwitchTab = Readonly<{ key: string; label: string }>;

/**
 * A row with a switch: only the tabs the web keeps (`neverRepeat` leaves
 * out one under three posters), in the switch's order; none left, none
 * sent. `tabs` `Unavailable`: the read that names them failed.
 */
export async function switchSection(
  loaders: ReadonlyArray<RowLoader>,
  index: number,
  heading: Heading,
  switchLabel: string,
  tabs: ReadonlyArray<SwitchTab> | Unavailable,
): Promise<AppLandingSection | null> {
  if (isUnavailable(tabs)) {
    return failedSection('switch', heading);
  }
  if (tabs.length === 0) {
    return null;
  }
  const plan = await planOf(loaders, index);
  if (isUnavailable(plan)) {
    return failedSection('switch', heading);
  }
  const kept = tabs.flatMap((tab) => {
    const shows = firstPaint(plan, tab.key);
    return tab.key in (plan.kind === 'tabs' ? plan.tabs : {}) &&
      hasEnoughPosters(shows.length)
      ? [{ key: tab.key, name: tab.label, shows }]
      : [];
  });
  return kept.length > 0
    ? landingSection('switch', heading, { switchLabel, tabs: kept })
    : null;
}

/** Where to start's second fact: episodes (genre, theme) or the network (country) */
export type StartSecond = 'episodes' | 'network';

const startPick = (
  pick: StartPick,
  kickers: StartKickers | undefined,
  second: StartSecond,
): AppStartPick => ({
  kicker: startKicker(pick.kind, kickers),
  // every fact the web's card draws at any width (`StartCard`)
  meta: metaItems(
    ['calendar', pick.year],
    second === 'network'
      ? ['variantTv', pick.network]
      : ['season', startEpisodes(pick.episodes)],
    ['clock', formatRuntime(pick.totalMinutes)],
  ),
  show: appShow(pick),
});

const START_HEADING: Heading = { id: 'start', title: START_TITLE };

/**
 * Where to start (`WhereToStart`): its picks in slot order, none under
 * three; failed when its read failed
 */
export function startSection(
  picks: ReadonlyArray<StartPick> | Unavailable,
  {
    id = START_HEADING.id,
    kickers,
    second = 'episodes',
  }: Readonly<{
    id?: string;
    kickers?: StartKickers;
    second?: StartSecond;
  }> = {},
): AppLandingSection | null {
  const heading = { ...START_HEADING, id };
  if (isUnavailable(picks)) {
    return failedSection('start', heading);
  }
  return hasEnoughPosters(picks.length)
    ? landingSection('start', heading, {
        picks: picks.map((pick) => startPick(pick, kickers, second)),
      })
    : null;
}

/**
 * Where to start under rows of the page (`LandingStart`): the picks those
 * rows don't draw, in slot order; failed when either read failed
 */
export async function keptStartSection(
  by: StartFor,
  value: string,
  loaders: ReadonlyArray<RowLoader>,
  index: number,
): Promise<AppLandingSection | null> {
  const [picks, kept] = await Promise.all([
    settled(getWhereToStart(by, value)),
    settled(keptShows(loaders, index)),
  ]);
  if (isUnavailable(picks) || isUnavailable(kept)) {
    return startSection(UNAVAILABLE);
  }
  return startSection(keptSlots(picks, kept));
}

/** A numbered list (`RankedList`): its place, the series, year and network */
export function rankedSection(
  items: ReadonlyArray<RankedShow> | Unavailable,
  heading: Heading,
): AppLandingSection | null {
  if (isUnavailable(items)) {
    return failedSection('ranked', heading);
  }
  return items.length > 0
    ? landingSection('ranked', heading, {
        ranked: items.map(
          (item, index): AppRankedItem => ({
            id: item.id,
            network: item.network ?? '',
            rank: index + 1,
            title: item.title,
            year: item.year === null ? '' : String(item.year),
          }),
        ),
      })
    : null;
}

/** A grid of posters (a length's landing): none under three */
export function gridSection(
  shows: ReadonlyArray<AppDiscoverShow> | Unavailable,
  heading: Heading,
): AppLandingSection | null {
  if (isUnavailable(shows)) {
    return failedSection('grid', heading);
  }
  return hasEnoughPosters(shows.length)
    ? landingSection('grid', heading, { shows: [...shows] })
    : null;
}

/** A hero with the parts its kind doesn't draw empty, and the kind's crumb */
export const landingHero = (
  kind: AppLandingKind,
  parts: Pick<AppLandingHero, 'title'> & Partial<AppLandingHero>,
): AppLandingHero => ({
  chips: [],
  chipsHeading: '',
  crumb: LANDING_CRUMB[kind].label,
  // the crumb opens the kind's index; a genre's and a theme's is plain
  // text, a length's goes back to the hub (the app's own tab)
  crumbTarget: Object.hasOwn(INDEX_COPY, kind) ? { kind, slug: null } : null,
  facts: [],
  line: '',
  logo: null,
  meta: [],
  spotlight: null,
  ...parts,
});

type SpotlightOf = Readonly<{
  backdrop: string | null;
  id: number;
  kicker: string;
  logo: string | null;
  meta: ReadonlyArray<AppMetaItem>;
  reason: string;
  title: string;
}>;

/** A hero's tile and whether an outage left a part of it out */
export type BuiltSpotlight = Readonly<{
  degraded: boolean;
  spotlight: AppLandingSpotlight | null;
}>;

/**
 * A hero's recommendation tile (`Spotlight`), with its title treatment's
 * ratio from the series' cached read (the show page's, which gave the tile
 * its logo), so the app holds its box before the logo loads. When that read
 * failed the tile goes without its logo, for the outage life, as the web's
 * tile does (`getThemeSpotlight`).
 */
export async function landingSpotlight(
  spot: SpotlightOf | null | Unavailable,
): Promise<BuiltSpotlight> {
  if (isUnavailable(spot) || !spot) {
    return { degraded: isUnavailable(spot), spotlight: null };
  }
  const series = await settled(loadSeries(spot.id));
  const known = isUnavailable(series) ? null : series;
  return {
    degraded: isUnavailable(series),
    spotlight: {
      backdrop: spot.backdrop ?? '',
      id: spot.id,
      kicker: spot.kicker,
      logo: spot.logo ?? '',
      logoRatio: known ? logoRatioOf(known) : null,
      meta: [...spot.meta],
      reason: spot.reason,
      title: spot.title,
    },
  };
}

/** The hero's count ("16,900 series"); none while unknown or unreadable */
export const countText = (count: number | null | Unavailable) =>
  isUnavailable(count) || count === null ? null : formatShows(count);

/** TMDB keywords as chips to their theme landings (a genre's sub-genres, a theme's neighbours) */
export const themeChips = (
  keywords: ReadonlyArray<Readonly<{ name: string; slug: string }>>,
): AppLandingChip[] =>
  keywords.map((keyword) => ({
    label: keywordLabel(keyword.name),
    target: { kind: 'theme', slug: keyword.slug },
  }));
