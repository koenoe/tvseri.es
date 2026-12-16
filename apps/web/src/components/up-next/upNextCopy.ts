import {
  type AppIcon,
  serviceOfSource,
  type UpNextItem,
} from '@tvseri.es/schemas';
import { DAY_MS, formatRuntime, hasAiredAt, todayUtc } from '@tvseri.es/utils';

import { APP_NAMES } from '@/components/brand/appNames';
import { formatAirWeekdayDate } from '@/lib/format/airDate';
import { formatMonthYear } from '@/lib/format/date';
import { formatWhen } from '@/lib/format/when';
import { allOutTodayText } from '@/lib/series/bingeCopy';

/**
 * Pure functions with an injected clock. Days are UTC calendar days: the card
 * renders on the server and hydrates in the viewer's zone, and both must write
 * the same words.
 */

/** One fact of the card's facts line; the line picks the glyph by `kind` */
export type UpNextFact = Readonly<{
  kind:
    | 'aired'
    | 'runtime'
    | 'latest'
    | 'finale'
    | 'next'
    | 'left'
    | 'seasons'
    | 'status'
    | 'total'
    | 'people'
    | 'trending';
  text: string;
  /** The one highlighted fact of the line */
  highlight?: boolean;
}>;

/**
 * How each fact is drawn, for both apps: its icon by name and whether only
 * a wide line has room for it (a phone's "58m · Next Sun Nov 15")
 */
export const FACT_LOOK: Readonly<
  Record<UpNextFact['kind'], Readonly<{ icon: AppIcon; wideOnly: boolean }>>
> = {
  aired: { icon: 'calendar', wideOnly: false },
  finale: { icon: 'flag', wideOnly: true },
  latest: { icon: 'onAir', wideOnly: true },
  left: { icon: 'season', wideOnly: false },
  next: { icon: 'calendar', wideOnly: false },
  people: { icon: 'users', wideOnly: false },
  runtime: { icon: 'clock', wideOnly: false },
  seasons: { icon: 'season', wideOnly: false },
  status: { icon: 'flag', wideOnly: false },
  total: { icon: 'clock', wideOnly: false },
  trending: { icon: 'onAir', wideOnly: false },
};

/** A fact of your own next episode's line (`ownerFacts`) */
type OwnerFact = UpNextFact &
  Readonly<{
    kind: 'aired' | 'finale' | 'latest' | 'left' | 'next' | 'runtime';
  }>;

function toPercent(part: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, (part / total) * 100));
}

/**
 * Where airing stops, 0 to 100; 100 (no tick) when everything of the season
 * aired. Counted from the season's first number (TMDB numbers some shows on
 * across seasons).
 */
export function airedPercent(item: UpNextItem): number {
  const { nextToAir, season, seasonTotal } = item;
  if (!nextToAir || nextToAir.season !== season || seasonTotal <= 0) {
    return 100;
  }
  const aired = nextToAir.episode - (item.firstEpisodeNumber ?? 1);
  return toPercent(aired, seasonTotal);
}

/** Done in the season (watched or skipped); watched on an answer without it */
const seasonDoneOf = (item: UpNextItem) =>
  item.seasonDone ?? item.seasonWatched;

/** The fill: done (watched or skipped) of the season; watched on an older answer */
export function watchedPercent(item: UpNextItem): number {
  return toPercent(seasonDoneOf(item), item.seasonTotal);
}

/**
 * "1 of 8 watched" (the bold half) and "1 to watch"; with skips in the
 * season it counts done, as the fill does: "3 of 8 done".
 */
export function progressLabel(item: UpNextItem) {
  const done = seasonDoneOf(item);
  const watched =
    done > item.seasonWatched
      ? `${done} of ${item.seasonTotal} done`
      : `${item.seasonWatched} of ${item.seasonTotal} watched`;
  return { toWatch: `${item.toWatch} to watch`, watched };
}

/** The card link's name: "Dexter, S02E02 Fallen" */
export const itemLabel = (item: UpNextItem) =>
  item.episodeTitle
    ? `${item.title}, ${item.code} ${item.episodeTitle}`
    : `${item.title}, ${item.code}`;

const RECENT_SYNC_TILE_MS = 7 * DAY_MS;

/**
 * When a synced watch came in, in running text: "today", "last night",
 * "Mon", "Oct 26". A rule the native app ports
 * (`contract/rules/relative-date/syncedWhen`).
 */
export function syncedWhen(at: number, now: number): string {
  const when = formatWhen(at, now, { capital: false });
  return when === 'yesterday' ? 'last night' : when;
}

/** "BBC iPlayer, last night": the service a synced watch came from, and when */
function syncedWhenLabel(
  item: Pick<UpNextItem, 'lastWatchedAt' | 'lastWatchedSource'>,
  now: number,
): string | null {
  const service = item.lastWatchedSource
    ? serviceOfSource(item.lastWatchedSource)
    : null;
  if (item.lastWatchedAt === null || service === null) {
    return null;
  }
  return `${APP_NAMES[service]}, ${syncedWhen(item.lastWatchedAt, now)}`;
}

/**
 * Synced watches name their service ("S02E04 · Netflix, last night" /
 * "S02E04 · Netflix, today" / "S02E04 · Netflix, Oct 26"); manual/CSV watches
 * stay plain in `lastWatchedLabel`.
 */
export function lastWatchedSyncLabel(
  item: Pick<
    UpNextItem,
    'lastWatchedAt' | 'lastWatchedCode' | 'lastWatchedSource'
  >,
  now: number,
): string | null {
  const synced = syncedWhenLabel(item, now);
  return synced === null || item.lastWatchedCode === null
    ? null
    : `${item.lastWatchedCode} · ${synced}`;
}

/**
 * An In progress row's line: a synced watch of the last week ("BBC iPlayer,
 * Mon"); null for an older or unsynced one. The row's badge already says
 * where you are, so the line leaves the episode out and fits beside it.
 */
export function recentSyncLabel(
  item: Pick<UpNextItem, 'lastWatchedAt' | 'lastWatchedSource'>,
  now: number,
): string | null {
  return item.lastWatchedAt !== null &&
    now - item.lastWatchedAt < RECENT_SYNC_TILE_MS
    ? syncedWhenLabel(item, now)
    : null;
}

/**
 * The row line's short form, the service alone ("Prime Video"): a row too
 * narrow for `recentSyncLabel` draws this instead, never a cut-off day
 */
export function recentSyncService(
  item: Pick<UpNextItem, 'lastWatchedAt' | 'lastWatchedSource'>,
  now: number,
): string | null {
  const service = item.lastWatchedSource
    ? serviceOfSource(item.lastWatchedSource)
    : null;
  return service !== null && recentSyncLabel(item, now) !== null
    ? APP_NAMES[service]
    : null;
}

/** "Last watched S02E01 yesterday" / "… Oct 26"; synced watches lead with their service */
export function lastWatchedLabel(
  item: Pick<
    UpNextItem,
    'lastWatchedAt' | 'lastWatchedCode' | 'lastWatchedSource'
  >,
  now: number,
): string | null {
  const synced = lastWatchedSyncLabel(item, now);
  if (synced) {
    return synced;
  }
  if (item.lastWatchedAt === null || item.lastWatchedCode === null) {
    return null;
  }
  const when = formatWhen(item.lastWatchedAt, now, { capital: false });
  return `Last watched ${item.lastWatchedCode} ${when}`;
}

/**
 * "All 10 out today": the season waited for in full came out in full today
 * (the comeback); null any other day
 */
export const allOutTodayLabel = (
  item: Pick<UpNextItem, 'allOutOn' | 'seasonTotal'>,
  now: number,
): string | null =>
  item.allOutOn === todayUtc(now) ? allOutTodayText(item.seasonTotal) : null;

/**
 * What is next for the season: "Next Sun Nov 15" for its next episode still
 * to air (as the progress bar's tick: another season's date, or one that
 * has aired, is no next of this one), else "Next season TBA"
 */
function nextFact(item: UpNextItem, now: number): OwnerFact | null {
  const upcoming = item.nextToAir;
  if (upcoming) {
    return upcoming.season === item.season && !hasAiredAt(upcoming.airDate, now)
      ? {
          kind: 'next',
          text: `Next ${formatAirWeekdayDate(upcoming.airDate, now)}`,
        }
      : null;
  }
  return item.nextSeasonTba ? { kind: 'next', text: 'Next season TBA' } : null;
}

function leftFact(item: UpNextItem): OwnerFact {
  const time = formatRuntime(item.timeLeftMinutes);
  return {
    kind: 'left',
    text: time ? `${item.toWatch} left · ${time}` : `${item.toWatch} left`,
  };
}

/**
 * The facts line of your own next episode: airing is runtime, Latest
 * episode, Next date; a full season out is Aired month, runtime, "4 left ·
 * 3h 50m"; a finale is runtime, Season finale, Next season TBA.
 */
export function ownerFacts(item: UpNextItem, now: number): OwnerFact[] {
  const quiet = !item.isLatest && !item.seasonFinale;
  const runtime = formatRuntime(item.runtime);
  const facts: Array<OwnerFact | null> = [
    quiet && item.airDate
      ? { kind: 'aired', text: `Aired ${formatMonthYear(item.airDate)}` }
      : null,
    runtime ? { kind: 'runtime', text: runtime } : null,
    item.isLatest
      ? { highlight: true, kind: 'latest', text: 'Latest episode' }
      : null,
    item.seasonFinale
      ? { highlight: true, kind: 'finale', text: 'Season finale' }
      : null,
    nextFact(item, now),
    quiet && item.toWatch > 1 ? leftFact(item) : null,
  ];
  return facts.filter((fact): fact is OwnerFact => fact !== null);
}
