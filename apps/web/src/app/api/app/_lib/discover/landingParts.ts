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
  plannedShows,
  visibleShows,
} from '@/lib/discover/landing/neverRepeat';
import {
  keptShows,
  planRow,
  type RowLoader,
} from '@/lib/discover/landing/planRow';
import { keptSlots } from '@/lib/discover/landing/startSlots';
import type {
  GridShow,
  RankedShow,
  RowShow,
} from '@/lib/discover/landing/types';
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
  AppLandingChip,
  AppLandingHero,
  AppLandingMetaItem,
  AppLandingSection,
  AppLandingShow,
  AppLandingSpotlight,
  AppMetaItem,
  AppPerWidth,
  AppRankedItem,
  AppStartPick,
} from './types';

type Kind = AppLandingSection['kind'];

/** A section's heading: its id, title and the subtitle beside it */
export type Heading = Readonly<{
  id: string;
  title: string;
  /** the title on a phone, where the web words it its own way ("New from the UK") */
  titlePhone?: string;
  subtitle?: string;
  icon?: AppIcon;
}>;

/** The same words at every width, or a phone's of their own */
export const perWidth = (wide: string, phone = wide): AppPerWidth => ({
  phone,
  wide,
});

/** A section with the parts its kind doesn't draw empty */
export const landingSection = (
  kind: Kind,
  { icon, id, subtitle, title, titlePhone }: Heading,
  parts: Partial<AppLandingSection> = {},
): AppLandingSection => ({
  cards: [],
  failed: false,
  icon: icon ?? null,
  id,
  kind,
  landscape: [],
  neverRepeat: null,
  nextCursor: null,
  picks: [],
  ranked: [],
  shows: [],
  subtitle: subtitle ?? '',
  switchLabel: '',
  tabs: [],
  title: perWidth(title, titlePhone),
  ...parts,
});

/** A section whose read failed: its heading, the app draws the failed state */
export const failedSection = (kind: Kind, heading: Heading) =>
  landingSection(kind, heading, { failed: true });

/** Words drawn from 768 only (the web's `max-md:hidden`) */
export const wideOnly = (
  text: string | null | undefined,
): AppPerWidth | null => (text ? { phone: '', wide: text } : null);

type MetaText = AppPerWidth | string | number | null | undefined;

/**
 * A landing's meta line: the items that have words at some width, each
 * with its icon by name, the same words at every width unless given per
 * width (`wideOnly`, or a phone's own)
 */
export const landingMeta = (
  ...items: ReadonlyArray<readonly [AppIcon, MetaText]>
): AppLandingMetaItem[] =>
  items.flatMap(([icon, text]) => {
    const words =
      typeof text === 'object' && text !== null
        ? text
        : perWidth(text == null ? '' : String(text));
    return words.phone === '' && words.wide === ''
      ? []
      : [{ icon, text: words }];
  });

/**
 * A meta line drawn the same at every width (a Spotlight's, a landscape
 * card's): the items that have words, each with its icon by name
 */
export const metaItems = (
  ...items: ReadonlyArray<
    readonly [AppIcon, string | number | null | undefined]
  >
): AppMetaItem[] =>
  landingMeta(...items).map(({ icon, text }) => ({ icon, text: text.wide }));

type Planned = Awaited<ReturnType<typeof planRow>>;

/** A row's plan, or its failed place for a read that threw (`GuardedSection`) */
const planOf = (
  loaders: ReadonlyArray<RowLoader>,
  index: number,
): Promise<Planned | Unavailable> => settled(planRow(loaders, index));

/** A series in a landing's row or grid; only a grid writes its runtime */
const landingShow = (
  show: Parameters<typeof appShow>[0],
  runtime?: string | null,
): AppLandingShow => ({ ...appShow(show), runtime: runtime ?? '' });

/**
 * A planned row's shows (or one tab's) as the web's first paint draws them
 * (`LandingShowRow`): every switch above on its first tab
 */
const firstPaint = (plan: PlannedRow<RowShow>, tab?: string) =>
  visibleShows(
    plan.kind === 'shows' ? plan.shows : (plan.tabs[tab ?? ''] ?? []),
    plan.drops,
    {},
    plan.limit,
  ).map((show) => landingShow(show));

/**
 * What a pressed tab above changes in a row (`LandingShowRow`): its shows
 * before the switches' drops, and the drops per switch and tab, in their
 * tabs' order. Null for a row with no switch above.
 */
const neverRepeatOf = (plan: PlannedRow<RowShow>) => {
  const drops = Object.entries(plan.drops).flatMap(([switchId, byTab]) =>
    Object.entries(byTab).map(([tab, ids]) => ({
      ids: [...ids],
      switch: switchId,
      tab,
    })),
  );
  return plan.kind === 'shows' && drops.length > 0
    ? {
        candidates: plan.shows.map((show) => landingShow(show)),
        drops,
        limit: plan.limit,
      }
    : null;
};

/**
 * A poster row (`LandingRow`) as the web plans it (`planRow`): left out
 * under three posters after the rows above, failed when its read failed.
 * Below a switch it's kept while a tab could fill it, as the web keeps
 * it: its first paint (`shows`) may be too few, and the app steps it
 * aside until another tab is pressed (`neverRepeat`).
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
  return hasEnoughPosters(plannedShows(plan))
    ? landingSection('row', heading, {
        neverRepeat: neverRepeatOf(plan),
        shows: firstPaint(plan),
      })
    : null;
}

export type SwitchTab = Readonly<{ key: string; label: string }>;

/**
 * A row with a switch: only the tabs the web keeps (`neverRepeat` leaves
 * out one under three posters), in the switch's order; none left, none
 * sent. `tabs` `Unavailable`: the read that names them failed. No landing
 * has a switch below another, so a tab's shows are its first paint.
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
): AppStartPick => {
  const runtime = formatRuntime(pick.totalMinutes);
  return {
    kicker: startKicker(pick.kind, kickers),
    // the web's card (`StartCard`): a phone leaves out the episodes, and a
    // country's runtime beside its network
    meta: landingMeta(
      ['calendar', pick.year],
      second === 'network'
        ? ['variantTv', pick.network]
        : ['season', wideOnly(startEpisodes(pick.episodes))],
      ['clock', second === 'network' ? wideOnly(runtime) : runtime],
    ),
    show: appShow(pick),
    why: pick.why,
  };
};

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

/** A grid's series with their runtimes (`ShowGridList`) */
export const gridShows = (shows: ReadonlyArray<GridShow>): AppLandingShow[] =>
  shows.map((show) => landingShow(show, show.runtime));

/** A grid of posters (a length's landing), read on from its cursor: none under three */
export function gridSection(
  page:
    | Readonly<{ items: ReadonlyArray<GridShow>; nextCursor: string | null }>
    | Unavailable,
  heading: Heading,
): AppLandingSection | null {
  if (isUnavailable(page)) {
    return failedSection('grid', heading);
  }
  return hasEnoughPosters(page.items.length)
    ? landingSection('grid', heading, {
        nextCursor: page.nextCursor,
        shows: gridShows(page.items),
      })
    : null;
}

/** The hub section a crumb opens (`/discover#duration`); '' for none */
const hubSectionOf = (href: string | undefined) =>
  href?.startsWith('/discover#') ? href.slice('/discover#'.length) : '';

/** A hero with the parts its kind doesn't draw empty, and the kind's crumb */
export const landingHero = (
  kind: AppLandingKind,
  parts: Pick<AppLandingHero, 'title'> & Partial<AppLandingHero>,
): AppLandingHero => ({
  chips: [],
  chipsHeading: '',
  crumb: LANDING_CRUMB[kind].label,
  // a length's crumb opens a section of the hub (the app's own tab)
  crumbHub: hubSectionOf(LANDING_CRUMB[kind].href),
  // the crumb opens the kind's index; a genre's and a theme's is plain text
  crumbTarget: Object.hasOwn(INDEX_COPY, kind) ? { kind, slug: null } : null,
  facts: [],
  line: perWidth(''),
  logo: null,
  meta: [],
  nativeName: null,
  scripts: null,
  spotlight: null,
  spotlightFailed: false,
  titleLang: '',
  ...parts,
});

type SpotlightOf = Readonly<{
  backdrop: string | null;
  id: number;
  kicker: string;
  logo: string | null;
  meta: ReadonlyArray<AppMetaItem>;
  reason: string;
  /** "4 seasons": the Watchlist / Seen it control's Finished */
  seasons: string | null;
  title: string;
}>;

/**
 * A hero's tile and whether an outage left a part of it out (`degraded`) or
 * the whole tile (`spotlightFailed`: its failed card, not "no tile")
 */
export type BuiltSpotlight = Readonly<{
  degraded: boolean;
  spotlight: AppLandingSpotlight | null;
  spotlightFailed: boolean;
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
    const failed = isUnavailable(spot);
    return { degraded: failed, spotlight: null, spotlightFailed: failed };
  }
  const series = await settled(loadSeries(spot.id));
  const known = isUnavailable(series) ? null : series;
  // the logo's read failing leaves the tile, without its ratio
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
      seasons: spot.seasons ?? '',
      title: spot.title,
    },
    spotlightFailed: false,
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
