import {
  type LibraryItem,
  type LibraryOn,
  type LibraryProgress,
  type LibraryShelf,
  parseEpisodeCode,
  seasonCode,
} from '@tvseri.es/schemas';
import { formatRuntime, initialOf, type LibraryLetter } from '@tvseri.es/utils';

import type { NarrowBelow } from '@/components/ui/tile/caption/CaptionFacts';

import { formatAirWeekdayDate, spokenAirDate } from '@/lib/format/airDate';
import { formatMonthDay } from '@/lib/format/calendarDay';
import {
  formatMonthYear,
  formatMonthYearSpoken,
  yearSuffix,
} from '@/lib/format/date';
import { finishedLabel } from '@/lib/format/finished';
import { estimateNote, estimateShort } from '@/lib/format/returnEstimate';
import { statusFact } from '@/lib/format/status';
import { bingeTileWords } from '@/lib/series/bingeCopy';

/** Which glyph a tile fact wears; `plain` has none */
export type TileFactKind =
  /** Waiting to binge: "All 10 out Fri Dec 18" */
  | 'binge'
  | 'ended'
  | 'favourite'
  | 'finished'
  /** Up to date: "Next episode Fri Dec 12" */
  | 'nextEpisode'
  | 'ongoing'
  | 'plain'
  | 'runtime'
  /** "Seen, no date": finished with every episode "I don't remember" */
  | 'seen'
  /** "Snoozed · back Mar 4", or "Snoozed" */
  | 'snoozed'
  /** Where a show was stopped ("S03E02"), or "Stopped" */
  | 'stopped'
  /** Caught up on a series still running */
  | 'upToDate'
  | 'watching'
  | 'watchlist';

export type TileFact = Readonly<{
  kind: TileFactKind;
  text: string;
  /** What a screen reader reads instead of `text` ("Stopped at S03E02") */
  spoken?: string;
  /**
   * Shorter words for a line narrower than `below` px, where `text` would
   * clip ("Fri Dec 18"); `below` is `text`'s widest form and its glyph
   */
  narrow?: Readonly<{ text: string; below: NarrowBelow }>;
  /** Words that need a phone tile's whole line: no glyph there ("S05 · Mar 2027") */
  bare?: true;
}>;

/**
 * One Library tile as the client draws it, trimmed on the server (about 250
 * bytes).
 */
export type TileView = Readonly<{
  id: number;
  title: string;
  slug: string;
  posterImage: string;
  /** The shelf's own date (Undo re-adds with it) */
  addedAt: number;
  /** Watching: the next episode's code badge ("S02E06") */
  code: string | null;
  meta: ReadonlyArray<TileFact>;
  /** Watching: the 4px line on the poster, in percent of every regular episode */
  line: Readonly<{ aired: number; watched: number }> | null;
  /** The owner's favourite, on every shelf but Favourites: the heart on the poster */
  heart: boolean;
  on: LibraryOn;
  /** At least one episode aired (the Remote's N) */
  hasAired: boolean;
  /** The season E opens the history sheet on */
  historySeason: number;
  /** The A–Z rail's letter of the title (The/A/An ignored) */
  initial: LibraryLetter;
  /** Finished with no dates at all (the welcome's Watched step) */
  undated: boolean;
  /** Watching: its season airs ("3 new · airing"), so the live tile keeps the wording */
  airing?: true;
  /** Watching: waiting to binge, as the server read it ("All 10 out Fri Dec 18") */
  waiting?: LibraryProgress['waiting'];
  /** Watching: when a snooze runs out, as the server read it ("Snoozed · back Mar 4") */
  snoozedUntil?: number;
}>;

const seasonOf = (code: string | null): number | null =>
  (code ? parseEpisodeCode(code)?.seasonNumber : null) ?? null;

const present = (facts: ReadonlyArray<TileFact | null>) =>
  facts.filter((fact): fact is TileFact => fact !== null);

/** Watchlist: "9h · Ongoing", "6h · Miniseries" */
function sizeFacts(item: LibraryItem): ReadonlyArray<TileFact> {
  const { facts } = item;
  if (!facts) {
    return [];
  }
  const hours = formatRuntime(facts.totalRuntime);
  const status =
    facts.type === 'Miniseries'
      ? ({ kind: 'ended', text: 'Miniseries' } as const)
      : statusFact(facts);
  return present([hours ? { kind: 'runtime', text: hours } : null, status]);
}

/** "5 to go", "1 new · airing", "Up to date" */
function leftText(
  progress: Readonly<Pick<LibraryProgress, 'airing' | 'toWatch'>> | null,
): string {
  if (!progress || progress.toWatch === 0) {
    return 'Up to date';
  }
  return progress.airing
    ? `${progress.toWatch} new · airing`
    : `${progress.toWatch} to go`;
}

/**
 * "Snoozed · back Mar 4" ("Back Mar 4" on a narrow tile: "Snoozed · back
 * Dec 30" is 162px with its glyph; on a phone without the glyph, as
 * "Back Dec 30" and it are 91px, a 360px phone's whole line): the day it
 * is back in Up next, never more than three months off, so no year;
 * "Snoozed" from an API that sends no date
 */
const snoozeFact = (snoozedUntil: number | undefined): TileFact => {
  if (snoozedUntil === undefined) {
    return SNOOZED;
  }
  const day = formatMonthDay(snoozedUntil);
  return {
    bare: true,
    kind: 'snoozed',
    narrow: { below: 165, text: `Back ${day}` },
    text: `Snoozed · back ${day}`,
  };
};

/**
 * Watching: "5 to go", "1 new · airing", "Up to date"; a season waited for
 * in full says what it waits for instead ("All 10 out Fri Dec 18", binge
 * glyph); a snooze leads ("Snoozed · back Mar 4"). The one rule: the
 * server's tile and the live tile (`liveTile.ts`) both say it.
 */
export function watchingFacts({
  progress,
  snoozedUntil,
}: Readonly<{
  progress:
    | Readonly<Pick<LibraryProgress, 'airing' | 'toWatch' | 'waiting'>>
    | null
    | undefined;
  /** Snoozed: when it runs out (`null` snoozed with no date); absent: not snoozed */
  snoozedUntil?: number | null;
}>): ReadonlyArray<TileFact> {
  const main: TileFact = progress?.waiting
    ? { kind: 'binge', ...bingeTileWords(progress.waiting) }
    : { kind: 'plain', text: leftText(progress ?? null) };
  return snoozedUntil === undefined
    ? [main]
    : [snoozeFact(snoozedUntil ?? undefined), main];
}

/**
 * Where a show was stopped and the month: "S03E02 · Dec 2026" behind the
 * stop glyph, read "Stopped at S03E02, December 2026". Two facts, so the month
 * drops whole before the code clips; "Stopped" alone with no place.
 */
function stopFacts(item: LibraryItem): ReadonlyArray<TileFact> {
  if (!item.stoppedAt) {
    return [{ kind: 'stopped', text: 'Stopped' }];
  }
  return [
    {
      kind: 'stopped',
      spoken: `Stopped at ${item.stoppedAt.code}`,
      text: item.stoppedAt.code,
    },
    {
      kind: 'plain',
      spoken: `, ${formatMonthYearSpoken(item.stoppedAt.at)}`,
      text: formatMonthYear(item.stoppedAt.at),
    },
  ];
}

/** "Finished Mar 15", or "Seen, no date" for a show marked without dates */
function finishedFact(
  item: LibraryItem,
  finishedAt: number,
  now: number,
): TileFact {
  return item.undated
    ? { kind: 'seen', text: 'Seen, no date' }
    : { kind: 'finished', text: finishedLabel(finishedAt, now) };
}

const UP_TO_DATE: TileFact = { kind: 'upToDate', text: 'Up to date' };
const SNOOZED: TileFact = { kind: 'snoozed', text: 'Snoozed' };

/**
 * "Next episode Fri Dec 12" ("Next episode Mar 4, 2027" in another year),
 * the day alone on a narrower tile ("Next episode Wed Dec 30" is 180px with
 * its glyph: only the widest tiles have room)
 */
function nextEpisodeFact(date: string, now: number): TileFact {
  const day = formatAirWeekdayDate(date, now);
  const year = Number(date.slice(0, 4));
  const spokenYear =
    year === new Date(now).getUTCFullYear() ? '' : yearSuffix(year);
  return {
    kind: 'nextEpisode',
    narrow: { below: 185, text: day },
    spoken: `Next episode ${spokenAirDate(date)}${spokenYear}`,
    text: `Next episode ${day}`,
  };
}

/**
 * When it is back without a day, short enough for any tile ("S05 · Mar
 * 2027", "S05 · 2027", "Renewed"; "probably" doesn't fit even a 158px
 * one), and in full for a screen reader
 */
function returnWords(
  returns: Exclude<NonNullable<LibraryItem['returns']>, { date: string }>,
): Readonly<{ spoken: string; text: string }> {
  if (returns.estimate) {
    return {
      spoken: estimateNote(returns.season, returns.estimate).spoken,
      text: estimateShort(returns.season, returns.estimate),
    };
  }
  return { spoken: 'Renewed, no date yet', text: 'Renewed' };
}

/**
 * Up to date: the day of the next episode (`nextEpisodeFact`), else when
 * the series is probably back (`returnWords`); its status when no coming
 * season is known ("Returning")
 */
function returnFacts(item: LibraryItem, now: number): ReadonlyArray<TileFact> {
  const { returns } = item;
  if (!returns) {
    const status = item.facts ? statusFact(item.facts) : null;
    return status ? [status] : [];
  }
  if ('date' in returns) {
    return [nextEpisodeFact(returns.date, now)];
  }
  return [{ bare: true, kind: 'ongoing', ...returnWords(returns) }];
}

/**
 * The owner's own state of a favourite: where it stopped, "Finished Mar
 * 15", "Up to date", "Snoozed", "Watching S02"
 */
function stateFacts(
  item: LibraryItem,
  now: number,
): ReadonlyArray<TileFact> | null {
  if (item.on.stopped) {
    return stopFacts(item);
  }
  if (item.finishedAt !== null) {
    return [finishedFact(item, item.finishedAt, now)];
  }
  if (item.on.upToDate) {
    return [UP_TO_DATE];
  }
  // a snoozed series is on Watching too: the snooze says more
  if (item.on.snoozed) {
    return [SNOOZED];
  }
  if (item.on.watching && item.progress?.lastSeason) {
    return [
      {
        kind: 'watching',
        text: `Watching ${seasonCode(item.progress.lastSeason)}`,
      },
    ];
  }
  return null;
}

/** All shows: one state per show, the strongest first (a snooze over the Watching it sits on) */
function allFact(on: LibraryOn): TileFact {
  if (on.snoozed) {
    return SNOOZED;
  }
  if (on.watching) {
    return { kind: 'watching', text: 'Watching' };
  }
  if (on.stopped) {
    return { kind: 'stopped', text: 'Stopped' };
  }
  if (on.upToDate) {
    return UP_TO_DATE;
  }
  if (on.finished) {
    return { kind: 'finished', text: 'Finished' };
  }
  if (on.watchlist) {
    return { kind: 'watchlist', text: 'Watchlist' };
  }
  return { kind: 'favourite', text: 'Favourite' };
}

function metaOf(
  item: LibraryItem,
  shelf: LibraryShelf,
  now: number,
): ReadonlyArray<TileFact> {
  switch (shelf) {
    case 'watching':
      return watchingFacts({
        progress: item.progress,
        ...(item.on.snoozed && { snoozedUntil: item.snoozedUntil ?? null }),
      });
    case 'watchlist':
      return sizeFacts(item);
    case 'finished':
      return item.finishedAt === null
        ? []
        : [finishedFact(item, item.finishedAt, now)];
    case 'up-to-date':
      return returnFacts(item, now);
    case 'favourites':
      return stateFacts(item, now) ?? sizeFacts(item).slice(0, 1);
    case 'stopped':
      return stopFacts(item);
    case 'all':
      return [allFact(item.on)];
  }
}

/** Favourites wears no heart: every tile on it is one */
export const shelfShowsHearts = (shelf: LibraryShelf) => shelf !== 'favourites';

/** A progress line's percent of every regular episode, to one decimal */
export const progressPercent = (part: number, whole: number) =>
  Math.round((Math.min(part, whole) / whole) * 1000) / 10;

/**
 * Every per-shelf rule of a tile. Pure: `now` decides "this year" (UTC, like
 * the rest of the profile).
 */
export function toTileView(
  item: LibraryItem,
  shelf: LibraryShelf,
  now: number,
): TileView {
  const { progress } = item;
  const watching = shelf === 'watching';
  const nextCode = progress?.next ?? null;
  return {
    addedAt: item.addedAt,
    ...(watching && progress?.airing && { airing: true }),
    ...(watching && progress?.waiting && { waiting: progress.waiting }),
    ...(watching &&
      item.snoozedUntil !== undefined && { snoozedUntil: item.snoozedUntil }),
    // Waiting or snoozed, the next episode isn't asked for: what it waits
    // for takes its place
    code: watching && !progress?.waiting && !item.on.snoozed ? nextCode : null,
    hasAired: item.facts?.hasAired ?? true,
    heart: shelfShowsHearts(shelf) && item.on.favourite,
    historySeason:
      seasonOf(nextCode) ??
      progress?.lastSeason ??
      seasonOf(progress?.lastWatched ?? null) ??
      1,
    id: item.id,
    initial: initialOf(item.title),
    line:
      watching && progress && progress.total > 0
        ? {
            aired: progressPercent(progress.aired, progress.total),
            // Done: watched or skipped, the aired ones less the open
            // (`toWatch`), as the API counted them
            watched: progressPercent(
              progress.aired - progress.toWatch,
              progress.total,
            ),
          }
        : null,
    meta: metaOf(item, shelf, now),
    on: item.on,
    posterImage: item.posterImage,
    slug: item.slug,
    title: item.title,
    undated: item.undated === true,
  };
}
