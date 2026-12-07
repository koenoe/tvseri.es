import type {
  AiringBinge,
  SeriesRuntimes,
  StoppedAt,
  WaitSeason,
} from '@tvseri.es/schemas';
import {
  formatDuration,
  formatDurationWords,
  isSeasonPremiere,
  minutesFor,
  plural,
} from '@tvseri.es/utils';
import { formatAirWeekdayDate, spokenAirDate } from '@/lib/format/airDate';
import { formatMonthYear, formatMonthYearSpoken } from '@/lib/format/date';
import { seasonPremiereFact, seasonPremieresText } from '@/lib/format/premiere';
import {
  airedRegularEpisodes,
  episodeTotalOf,
  isSeasonStarted,
  toPercentage,
} from '@/lib/marking/progress';
import type { SeasonInfo, SeriesBase, SeriesMarks } from '@/lib/marking/types';
import { allOutText, waitingText } from '@/lib/series/bingeCopy';

import { episodeMap, isPlainFill, type Run } from './progressMap';

/**
 * One fact of the line, the same words at every width but the binge day's
 * (`short`: a phone drops its weekday); `icon`: drawn with its small line
 * icon (the line with skips, the wait).
 */
export type LinePart = Readonly<{
  kind:
    | 'count'
    | 'watched'
    | 'skipped'
    | 'toWatch'
    | 'left'
    | 'next'
    /** "all 10 out Fri Dec 18": the binge day, for everyone */
    | 'allOut'
    /** "Waiting to binge · all 10 out Fri Dec 18": the viewer waits for the full season */
    | 'waiting'
    /** "Stopped at S02E03 · Dec 2026": the viewer stopped the show */
    | 'stopped';
  text: string;
  /** The words on a phone, when they differ ("all 10 out Dec 18") */
  short?: string;
  icon: boolean;
}>;

/**
 * Done = watched + skipped, of every regular episode. With no skips it reads as
 * it always has ("60% · 6 of 10 watched · 2h left"); with skips, "76% · 312
 * watched · 68 skipped · 46h left". Pure: the client islands feed it the
 * store's view.
 */
export type ProgressLine = Readonly<{
  /** "76%" */
  percent: string;
  /** The same share as a number, 0–100 */
  share: number;
  parts: ReadonlyArray<LinePart>;
  label: string;
  /** Every regular episode in order, as runs */
  runs: ReadonlyArray<Run>;
  /** Watched in order, no skips: today's single fill (`watched`) */
  plain: boolean;
  /** The plain fill's share, 0–100 */
  watched: number;
  /** The aired share, 0–100 (100 unless a season airs) */
  aired: number;
  /** A season airs: a tick at the aired share, the rest not aired */
  airing: boolean;
}>;

/** Before the store has the show (the history sheet): its announced episodes, nothing aired or watched */
export const unseeded = (
  seasons: ReadonlyArray<
    Pick<
      SeasonInfo,
      | 'airedEpisodeCount'
      | 'episodeCount'
      | 'placeholder'
      | 'seasonNumber'
      | 'started'
    >
  >,
) => ({
  seasons: seasons.map((season) => ({
    airedEpisodeCount: 0,
    episodeCount: season.episodeCount,
    ...(season.placeholder && { placeholder: season.placeholder }),
    seasonNumber: season.seasonNumber,
    // Started before its aired count is zeroed: what the totals count
    ...(isSeasonStarted(season) && { started: true as const }),
  })),
  skipped: [],
  watched: {},
});

/** No runtimes known yet: no time left or in all */
export const NO_RUNTIMES: SeriesRuntimes = {};

/** TMDB's next episode to air, while it is dated (`airDate`: `YYYY-MM-DD`) */
export type NextAir = Readonly<{
  airDate: string;
  seasonNumber: number;
  episodeNumber: number;
}>;

/** The series' next episode to air, while one is dated */
export const nextAirOf = (
  series: Readonly<{ nextEpisodeToAir?: NextAir | null }>,
): NextAir | null => {
  const next = series.nextEpisodeToAir;
  return next?.airDate
    ? {
        airDate: next.airDate,
        episodeNumber: next.episodeNumber,
        seasonNumber: next.seasonNumber,
      }
    : null;
};

type Options = Readonly<{
  /** Minutes per episode by season number (index = episode number − 1). */
  runtimes: SeriesRuntimes;
  next: NextAir | null;
  /** The airing season to wait out and its binge day (the page's) */
  binge?: AiringBinge | null;
  /** The viewer waits for it (`waitingIn`): the quiet text in place of the drip */
  waiting?: WaitSeason | null;
  /** Where the viewer stopped the show, while it is: the tail says so instead */
  stopped?: StoppedAt | null;
}>;

/**
 * The runtime of some episodes, in minutes, by the one "time left" rule
 * (`minutesFor`: an unknown one is its season's mean; the page has no series
 * average). 0 when one is still unknown: the line then says no time.
 */
function minutesOf(
  episodes: ReadonlyArray<
    Readonly<{ seasonNumber: number; episodeNumber: number }>
  >,
  runtimes: SeriesRuntimes,
): number {
  const refs = episodes.map((ref) => ({
    episode: ref.episodeNumber,
    season: ref.seasonNumber,
  }));
  return minutesFor(refs, runtimes, null) ?? 0;
}

/** The binge day's tail: "all 10 out Fri Dec 18", or the quiet wait */
function bingePart(binge: AiringBinge, waiting: boolean): LinePart | null {
  if (waiting) {
    return {
      icon: true,
      kind: 'waiting',
      short: waitingText(binge, true),
      text: waitingText(binge),
    };
  }
  const text = allOutText(binge);
  const short = allOutText(binge, true);
  return text && short
    ? {
        icon: false,
        kind: 'allOut',
        short: lowerFirst(short),
        text: lowerFirst(text),
      }
    : null;
}

/** "All 10 out" in the middle of a line: "all 10 out" */
const lowerFirst = (text: string) =>
  text.charAt(0).toLowerCase() + text.slice(1);

const linePart = (
  kind: LinePart['kind'],
  text: string,
  icon = false,
): LinePart => ({ icon, kind, text });

/**
 * The line's time left: whole hours from 10h up ("124h", so a long show's
 * line fits a phone), hours and minutes under that ("8h 46m"). The line's
 * own rule: `formatDuration` stays exact everywhere else.
 */
const LONG_MINUTES = 10 * 60;
const timeLeftMinutes = (minutes: number) =>
  minutes >= LONG_MINUTES ? Math.round(minutes / 60) * 60 : minutes;

/**
 * The season the next episode opens while none of it has aired: a new
 * season's premiere, which no total counts yet (`countedSeasons`)
 */
function premiereOf(
  seasons: ReadonlyArray<
    Pick<
      SeasonInfo,
      'airedEpisodeCount' | 'firstEpisodeNumber' | 'seasonNumber' | 'started'
    >
  >,
  next: NextAir,
): number | null {
  if (next.seasonNumber === 0 || !isSeasonPremiere(next, seasons)) {
    return null;
  }
  const season = seasons.find(
    (item) => item.seasonNumber === next.seasonNumber,
  );
  return season && isSeasonStarted(season) ? null : next.seasonNumber;
}

/**
 * When the next episode airs, shown and spoken: "next Fri Nov 13", or a new
 * season's premiere, "S09 Wed Jan 6" ("Season 9 premieres Wednesday
 * January 6"); null with no date
 */
function nextOf(
  seasons: Parameters<typeof premiereOf>[0],
  next: NextAir | null,
): Readonly<{ text: string; spoken: string; premiere: boolean }> | null {
  const day = formatAirWeekdayDate(next?.airDate ?? '');
  if (!next || !day) {
    return null;
  }
  const spokenDay = spokenAirDate(next.airDate);
  const premiere = premiereOf(seasons, next);
  return premiere === null
    ? {
        premiere: false,
        spoken: `next episode ${spokenDay}`,
        text: `next ${day}`,
      }
    : {
        premiere: true,
        spoken: seasonPremieresText(premiere, spokenDay),
        text: seasonPremiereFact(premiere, day),
      };
}

const countOf = (runs: ReadonlyArray<Run>, state: Run['state']) =>
  runs.reduce((sum, run) => (run.state === state ? sum + run.count : sum), 0);

/**
 * The count facts: "6 of 10 watched" with no skips, "312 watched · 68
 * skipped" (with their icons) with some.
 */
const countParts = (
  watched: number,
  skipped: number,
  total: number,
): ReadonlyArray<LinePart> =>
  skipped > 0
    ? [
        linePart('watched', `${watched} watched`, true),
        linePart('skipped', `${skipped} skipped`, true),
      ]
    : [linePart('count', `${watched} of ${total} watched`)];

/**
 * The line's counts as plain text ("21 of 47 watched", "21 watched · 1
 * skipped"), for the history sheet's show row: the same numbers and words
 * as the line, without the bar or the time left.
 */
export function countsText(series: SeriesMarks): string {
  const { runs, total } = episodeMap(series, { nextAirs: false });
  return countParts(countOf(runs, 'watched'), countOf(runs, 'skipped'), total)
    .map((part) => part.text)
    .join(' · ');
}

export function progressLine(
  series: SeriesMarks,
  options: Options,
): ProgressLine {
  const next = nextOf(series.seasons, options.next);
  // A season airs only while an announced episode has a date: an undated
  // one is not watchable yet, and the line says nothing about it
  const map = episodeMap(series, { nextAirs: next !== null });
  const { aired, runs, total } = map;
  const isAiring = map.airing;
  const watched = countOf(runs, 'watched');
  const skipped = countOf(runs, 'skipped');
  // Left = aired, neither watched nor skipped (one rule for the page)
  const left = map.open;
  const minutesLeft = minutesOf(left, options.runtimes);
  const share = toPercentage(watched + skipped, total);
  const percent = `${share}%`;
  const withSkips = skipped > 0;
  // At 0% what is left is the total again: said once something is done
  const leftCount = watched + skipped > 0 ? left.length : 0;
  // Between seasons the premiere takes the time left's place, as the
  // next episode does while a season airs
  const nextTail = next !== null && (isAiring || next.premiere) ? next : null;

  const counts = countParts(watched, skipped, total);
  const { binge, stopped } = options;
  // a stopped show says where, in the tail's one slot (a phone drops the month)
  const stoppedPart: LinePart | null = stopped
    ? {
        icon: true,
        kind: 'stopped',
        short: `Stopped at ${stopped.code}`,
        text: `Stopped at ${stopped.code} · ${formatMonthYear(stopped.at)}`,
      }
    : null;
  const waitingPart = binge && options.waiting ? bingePart(binge, true) : null;
  const tail = stoppedPart
    ? [stoppedPart]
    : waitingPart
      ? [waitingPart]
      : nextTail
        ? [
            leftCount > 0 ? linePart('toWatch', `${leftCount} to watch`) : null,
            linePart('next', nextTail.text, withSkips),
            binge ? bingePart(binge, false) : null,
          ]
        : [
            minutesLeft > 0
              ? linePart(
                  'left',
                  `${formatDuration(timeLeftMinutes(minutesLeft))} left`,
                  withSkips,
                )
              : null,
          ];

  const spokenCounts = withSkips
    ? `${percent} done: ${watched} watched, ${skipped} skipped`
    : `${percent} watched: ${watched} of ${total}`;
  const allOutSpoken = binge?.date ? spokenAirDate(binge.date) : '';
  const spoken = stopped
    ? [
        spokenCounts,
        `stopped at ${stopped.code}, ${formatMonthYearSpoken(stopped.at)}`,
      ]
    : waitingPart
      ? [
          spokenCounts,
          `waiting to binge, all ${binge?.count} out`,
          allOutSpoken || 'date to come',
        ]
      : [
          spokenCounts,
          leftCount > 0
            ? `${leftCount} ${nextTail ? 'to watch' : 'to go'}`
            : null,
          !nextTail && minutesLeft > 0
            ? `${formatDurationWords(timeLeftMinutes(minutesLeft))} left`
            : null,
          nextTail ? nextTail.spoken : null,
          nextTail && allOutSpoken
            ? `all ${binge?.count} out ${allOutSpoken}`
            : null,
        ];

  return {
    aired: isAiring ? (aired / total) * 100 : total > 0 ? 100 : 0,
    airing: isAiring,
    label: spoken.filter(Boolean).join(', '),
    parts: [...counts, ...tail].filter((item) => item !== null),
    percent,
    plain: isPlainFill(runs),
    runs,
    share,
    watched: total > 0 ? (watched / total) * 100 : 0,
  };
}

/**
 * Signed out, the line states the series' size in place of a viewer's
 * progress, fact by fact: "47 episodes · 26h 51m in all" (its aired
 * regular episodes and their runtime; just the count when no runtime is
 * known). Before anything airs it counts every episode and, as the
 * signed-in line does, says when the next one is: "8 episodes · next Fri
 * Nov 13".
 */
export function sizeLine(
  series: Pick<SeriesBase, 'seasons'>,
  options: Options,
): ReadonlyArray<string> {
  const aired = airedRegularEpisodes(series);
  const total = episodeTotalOf(series);
  const count = aired.length > 0 ? aired.length : total;
  // A show of placeholders only has no size yet
  const episodes = count > 0 ? plural(count, 'episode') : null;
  const { binge } = options;
  const allOut = binge?.date
    ? `Season ${binge.season} all out ${formatAirWeekdayDate(binge.date)}`
    : null;
  if (aired.length === 0) {
    const next = nextOf(series.seasons, options.next);
    return [episodes, next?.text ?? null, allOut].filter(
      (fact) => fact !== null,
    );
  }
  const minutes = minutesOf(aired, options.runtimes);
  return [
    episodes,
    minutes > 0 ? `${formatDuration(minutes)} in all` : null,
    allOut,
  ].filter((fact) => fact !== null);
}

const NOTHING_WATCHED = { skipped: [], watched: {} } as const;

/**
 * Signed out, the same control in the same place: the empty bar (the aired
 * share, an airing season's tick), the series' size in the line's place
 * (`sizeLine`), and the button's label saying it too: "Watch history: 47
 * episodes · 26h 51m in all".
 */
export function visitorLine(
  series: Pick<SeriesBase, 'seasons'>,
  options: Pick<Options, 'binge' | 'next' | 'runtimes'>,
): Readonly<{
  label: string;
  line: ProgressLine;
  size: ReadonlyArray<string>;
}> {
  const size = sizeLine(series, options);
  return {
    label: ['Watch history', size.join(' · ')].filter(Boolean).join(': '),
    line: progressLine(
      { ...series, ...NOTHING_WATCHED },
      { ...options, stopped: null, waiting: null },
    ),
    size,
  };
}
