import { paramountRow } from '@tvseri.es/import';

import { readFailure } from '@/lib/connections/http';
import type { CookieJar } from '@/lib/connections/jar';
import {
  newestFirst,
  noneNamed,
  reachedCredits,
} from '@/lib/connections/plays';
import {
  type HistoryEntry,
  isPastCutoff,
  type ReadFailure,
  type ReadPageOptions,
} from '@/lib/connections/reader';
import type { SweepRead } from '@/lib/connections/sweptPages';

import { prepareParamountCatalogue } from './catalogue';
import { LABEL, type ParamountProfile } from './client';
import { type Named as NamedEpisodes, nameEpisodes } from './episodes';
import { readDates, readStarted } from './records';

/**
 * One run's read of the whole history: the market's listing (listed over
 * earlier steps), every show's started episodes, then one date per episode
 * and film. A record's date is the end of its last play, so each video is
 * one play. Each step opens a fresh session, so this runs once per step;
 * a page's episodes are named as it's handed out (`entriesOf`).
 */

export type Play = Readonly<{
  /** The content id */
  key: string;
  /** Seconds, where the last play stopped; null for a film (not given) */
  position: number | null;
  /** The show's slug; null for a film */
  slug: string | null;
  watchedAt: number;
}>;

/** Out of time past the listing: the next step reads every record again */
const STALLED = { ok: true, pending: 'stalled' } as const;

export type Run = Readonly<{
  jar: CookieJar;
  market: string;
  pace: () => Promise<void>;
  profile: ParamountProfile;
}>;

export const sweep = async (
  { jar, market, pace, profile }: Run,
  hasTime: () => boolean,
): Promise<SweepRead<Play>> => {
  const catalogue = await prepareParamountCatalogue({
    builder: profile.userId,
    hasTime,
    jar,
    kids: profile.kids,
    market,
    now: Date.now(),
    pace,
  });
  if (!catalogue.ok) {
    return catalogue;
  }
  if ('pending' in catalogue) {
    return { ok: true, pending: 'listed' };
  }
  const started = await readStarted({
    hasTime,
    jar,
    pace,
    slugs: catalogue.shows,
    userId: profile.userId,
  });
  if (!started.ok || 'outOfTime' in started) {
    return started.ok ? STALLED : started;
  }
  // Episodes and films in the same batches: the receiver takes any video
  const dated = await readDates({
    hasTime,
    ids: [...started.started.map(({ id }) => id), ...catalogue.films],
    jar,
    pace,
  });
  if (!dated.ok || 'outOfTime' in dated) {
    return dated.ok ? STALLED : dated;
  }
  const { dates } = dated;
  const undated = started.started.filter(({ id }) => !dates.has(id)).length;
  if (started.started.length > 0 && undated === started.started.length) {
    // Every started episode undated is the date query changing, never no history
    console.error(`[${LABEL}] none of ${undated} started episodes dated`);
    return readFailure('changed');
  }
  const items: Play[] = [
    ...started.started.flatMap(({ id, position, slug }): Play[] => {
      const watchedAt = dates.get(id);
      return watchedAt ? [{ key: id, position, slug, watchedAt }] : [];
    }),
    ...catalogue.films.flatMap((id): Play[] => {
      const watchedAt = dates.get(id);
      return watchedAt
        ? [{ key: id, position: null, slug: null, watchedAt }]
        : [];
    }),
  ];
  return { invalid: undated, items: items.sort(newestFirst), ok: true };
};

/** A page of films, or of plays before the cut-off: nothing to name */
const NONE_NAMED: NamedEpisodes = {
  episodes: new Map(),
  failed: new Map(),
  ok: true,
  unlisted: 0,
};

type Named =
  | Readonly<{
      answered: ReadonlyArray<string>;
      entries: ReadonlyArray<HistoryEntry>;
      ok: true;
    }>
  | ReadFailure;

/**
 * A page's plays as entries. A play before the cut-off needs no name: the
 * run ends on it. A film is counted, never written: nothing says how far it
 * was played, so a dated one counts.
 */
export const entriesOf = async (
  { jar, market, pace }: Run,
  plays: ReadonlyArray<Play>,
  firstIndex: number,
  {
    readPast = new Set(),
    stopBefore,
  }: Pick<ReadPageOptions, 'readPast' | 'stopBefore'>,
): Promise<Named> => {
  const wanted = new Map<string, string[]>();
  for (const { key, slug, watchedAt } of plays) {
    if (slug && !isPastCutoff(watchedAt, stopBefore)) {
      wanted.set(slug, [...(wanted.get(slug) ?? []), key]);
    }
  }
  const named =
    wanted.size === 0
      ? NONE_NAMED
      : await nameEpisodes({
          jar,
          market,
          now: Date.now(),
          pace,
          readPast,
          wanted,
        });
  if (!named.ok) {
    return named;
  }
  const busy = [...named.failed].flatMap(([slug, failure]) =>
    failure.reason === 'unavailable' && !readPast.has(slug) ? [slug] : [],
  );
  if (busy.length > 0) {
    // Left out, their plays would be behind the next sync's cut-off
    return { ...readFailure('unavailable'), busy };
  }
  for (const [slug, failure] of named.failed) {
    console.warn(
      `[${LABEL}] ${slug}'s plays left out: its episodes unread (${failure.reason})`,
    );
  }
  let episodes = 0;
  let nameless = 0;
  /** Shows named on this page, and those named only by their slug */
  const shows = new Set<string>();
  const guessedShows = new Set<string>();
  const entries = plays.flatMap((play, at): HistoryEntry[] => {
    const { key, position, slug, watchedAt } = play;
    if (!slug || isPastCutoff(watchedAt, stopBefore)) {
      return [{ key, row: null, watchedAt }];
    }
    if (named.failed.has(slug)) {
      return [];
    }
    const episode = named.episodes.get(key);
    if (!episode) {
      // Not in its show's list: a clip or a withdrawn episode, counted below
      return [];
    }
    episodes += 1;
    const row = paramountRow(
      {
        episodeNumber: episode.episode,
        seasonNumber: episode.season,
        showTitle: episode.showTitle,
        title: episode.title,
      },
      firstIndex + at,
      watchedAt,
    );
    // Without a runtime, finished can't be told: never read as unfinished
    if (!row || episode.runtime <= 0) {
      nameless += 1;
      return [];
    }
    shows.add(slug);
    if (episode.guessed) {
      guessedShows.add(slug);
    }
    const guessed = episode.guessed && { guessed: true as const };
    return reachedCredits({ position: position ?? 0, runtime: episode.runtime })
      ? [{ ...guessed, key, row, watchedAt }]
      : [{ ...guessed, key, row, unfinished: true, watchedAt }];
  });
  // Two shows or more and not one list with its title: the lists' shape
  // changed, not shows that lack one. One such show alone is read by its slug
  if (
    noneNamed(episodes, nameless) ||
    (shows.size >= 2 && guessedShows.size === shows.size)
  ) {
    return readFailure('changed');
  }
  if (named.unlisted > 0) {
    console.warn(
      `[${LABEL}] ${named.unlisted} plays left out: not in their show’s episode list`,
    );
  }
  if (nameless > 0) {
    console.warn(
      `[${LABEL}] ${nameless} plays left out: their episodes unnamed`,
    );
  }
  const answered = [...wanted.keys()].filter((slug) => !named.failed.has(slug));
  return { answered, entries, ok: true };
};
