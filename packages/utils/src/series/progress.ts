import { type EpisodeRef, episodeCode } from '@tvseri.es/schemas';

import { episodeNumbersOf } from './episodeNumbers';

/**
 * A season as progress reads it: how many of its episodes have aired (its
 * first `airedCount`, numbered from `firstEpisodeNumber`: 1 unless TMDB
 * numbers the show on across seasons). Season 0 (specials) never counts.
 */
type ProgressSeason = Readonly<{
  seasonNumber: number;
  airedCount: number;
  firstEpisodeNumber?: number;
}>;

export type SeasonCounts = Readonly<{
  seasonNumber: number;
  aired: number;
  /** Aired and watched */
  watched: number;
  /** Aired, skipped and not watched */
  skipped: number;
  /** Aired, neither watched nor skipped */
  open: number;
  /** Aired and watched or skipped: the season's fill */
  done: number;
}>;

export type ShowProgress = Readonly<{
  /** The aired regular episodes, in order */
  aired: ReadonlyArray<EpisodeRef>;
  /** Aired and watched: a row outside the aired episodes never counts */
  watched: number;
  /** Aired, skipped and not watched */
  skipped: number;
  /** Aired and watched or skipped: what every fill and percentage draws */
  done: number;
  /** Aired, neither watched nor skipped, in order: what's left */
  open: ReadonlyArray<EpisodeRef>;
  /**
   * The next episode to watch: after the latest/highest watched episode when
   * started (never suggesting an untouched earlier season like S01E01 while
   * S07 has more), else the first open episode. Null exactly when nothing
   * aired is open.
   */
  nextUp: EpisodeRef | null;
  /** Any regular episode watched, aired or not (specials and skips aside) */
  started: boolean;
  /** Something aired and every aired episode watched (skips don't count) */
  isComplete: boolean;
  /** Started, something aired, and no aired episode open: Finished */
  isFinished: boolean;
  /** The same counts per regular season, in season order */
  seasons: ReadonlyArray<SeasonCounts>;
}>;

const isRegularCode = (code: string) => !code.startsWith('S00');

type SeasonMarks = Readonly<{
  watched: ReadonlySet<string>;
  skipped: ReadonlySet<string>;
}>;

function readSeason(season: ProgressSeason, marks: SeasonMarks) {
  const aired: EpisodeRef[] = [];
  const open: EpisodeRef[] = [];
  let highestWatched: EpisodeRef | null = null;
  let watched = 0;
  let skipped = 0;
  for (const episodeNumber of episodeNumbersOf(season, season.airedCount)) {
    const ref = { episodeNumber, seasonNumber: season.seasonNumber };
    const code = episodeCode(ref);
    aired.push(ref);
    if (marks.watched.has(code)) {
      watched += 1;
      highestWatched = ref;
    } else if (marks.skipped.has(code)) {
      skipped += 1;
    } else {
      open.push(ref);
    }
  }
  const counts: SeasonCounts = {
    aired: aired.length,
    done: watched + skipped,
    open: open.length,
    seasonNumber: season.seasonNumber,
    skipped,
    watched,
  };
  return { aired, counts, highestWatched, open };
}

const isAfterEpisode = (a: EpisodeRef, b: EpisodeRef): boolean =>
  a.seasonNumber > b.seasonNumber ||
  (a.seasonNumber === b.seasonNumber && a.episodeNumber > b.episodeNumber);

/**
 * Next episode to suggest:
 * - Unstarted, or started from Season 1 (including unmarking an earlier
 *   episode or season once Season 1 has been watched): the first open episode.
 * - Started at a later season (`firstWatchedSeason > 1`, e.g. jumped straight
 *   into Season 7 on Netflix without touching Seasons 1–6): advance from the
 *   highest watched episode first (`S07E09` -> `S07E10` / `S08E01`), then any
 *   remaining open episode from `firstWatchedSeason` onward, and only fall
 *   back to an untouched earlier season (`S01E01`) once nothing from there on
 *   is open: a show with an open episode is Watching, and Watching always
 *   has an Up next.
 */
function pickNextUp(
  open: ReadonlyArray<EpisodeRef>,
  seasons: ReadonlyArray<SeasonCounts>,
  highestWatched: EpisodeRef | null,
): EpisodeRef | null {
  if (open.length === 0) {
    return null;
  }
  const firstWatchedSeason =
    seasons.find((season) => season.watched > 0)?.seasonNumber ?? null;
  if (
    firstWatchedSeason === null ||
    firstWatchedSeason <= 1 ||
    !highestWatched
  ) {
    return open[0] ?? null;
  }
  return (
    open.find((ref) => isAfterEpisode(ref, highestWatched)) ??
    open.find((ref) => ref.seasonNumber >= firstWatchedSeason) ??
    open[0] ??
    null
  );
}

/**
 * A season (or any set of aired episodes) done, as a show is Finished: one
 * watched at least and none open, so a skip counts as done but skips alone
 * never do. Its eye unmarks it; a mark leaves the skips skipped.
 */
export const isDone = (
  counts: Pick<SeasonCounts, 'open' | 'watched'>,
): boolean => counts.watched > 0 && counts.open === 0;

/**
 * One season's counts by the same rule, specials included (a season's own
 * header); a show's progress is `showProgress`.
 */
export const seasonCounts = (
  season: ProgressSeason,
  marks: Readonly<{ watched: Iterable<string>; skipped: Iterable<string> }>,
): SeasonCounts =>
  readSeason(season, {
    skipped: new Set(marks.skipped),
    watched: new Set(marks.watched),
  }).counts;

/**
 * The one definition of a show's progress, for the API (list placement, the
 * overview, the library) and the web (the show page, the controls, the
 * library ids): from its seasons' aired counts and the viewer's watched and
 * skipped episode codes (`S01E02`).
 */
export function showProgress(
  input: Readonly<{
    seasons: ReadonlyArray<ProgressSeason>;
    watched: Iterable<string>;
    skipped: Iterable<string>;
  }>,
): ShowProgress {
  const marks = {
    skipped: new Set(input.skipped),
    watched: new Set(input.watched),
  };
  const watched = marks.watched;
  const aired: EpisodeRef[] = [];
  const open: EpisodeRef[] = [];
  const seasons: SeasonCounts[] = [];
  let highestWatched: EpisodeRef | null = null;
  let watchedCount = 0;
  let skippedCount = 0;

  const regular = input.seasons
    .filter((season) => season.seasonNumber > 0)
    .sort((a, b) => a.seasonNumber - b.seasonNumber);
  for (const season of regular) {
    const read = readSeason(season, marks);
    aired.push(...read.aired);
    open.push(...read.open);
    if (read.highestWatched) {
      highestWatched = read.highestWatched;
    }
    watchedCount += read.counts.watched;
    skippedCount += read.counts.skipped;
    seasons.push(read.counts);
  }

  const started = [...watched].some(isRegularCode);
  const somethingAired = aired.length > 0;
  return {
    aired,
    done: watchedCount + skippedCount,
    isComplete: somethingAired && watchedCount === aired.length,
    isFinished: started && somethingAired && open.length === 0,
    nextUp: pickNextUp(open, seasons, highestWatched),
    open,
    seasons,
    skipped: skippedCount,
    started,
    watched: watchedCount,
  };
}

/**
 * Which list a show belongs in: Finished (`watched`) once finished, In
 * progress while started with something open, none when nothing regular is
 * watched or nothing has aired.
 */
export type ListState = 'watched' | 'in_progress' | 'none';

export const listStateOf = (
  progress: Pick<ShowProgress, 'aired' | 'isFinished' | 'started'>,
): ListState => {
  if (!progress.started || progress.aired.length === 0) {
    return 'none';
  }
  return progress.isFinished ? 'watched' : 'in_progress';
};
