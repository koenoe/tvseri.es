import { disneyRow } from '@tvseri.es/import';

import { candidatesOf, showsPlayed } from '@/lib/connections/candidates';
import { readFailure } from '@/lib/connections/http';
import { noneNamed } from '@/lib/connections/plays';
import type {
  HistoryEntry,
  ReadFailure,
  SweepPlan,
} from '@/lib/connections/reader';
import type { SweepRead } from '@/lib/connections/sweptPages';

import { prepareDisneyCatalogue, seriesNameOf } from './catalogue';
import { type DisneySession, LABEL } from './client';
import {
  readContinueWatching,
  readFeedStates,
  readStates,
  type States,
} from './history';
import { type DatedState, playsOf } from './plays';
import type { DisneyTitle } from './titles';

/**
 * One run's read of the history: the market's catalogue (listed over
 * earlier steps), the states of the titles the plan asks about (every one
 * on a full sweep; otherwise the candidates, ../connections/candidates.ts,
 * Continue Watching's series among them), the feed's partial plays, and the
 * rules. Each step opens a fresh session, so this runs once per step.
 */

type Dated = Readonly<{ state: DatedState; title: DisneyTitle }>;

/** Out of time past the catalogue: the next step reads every state again */
const STALLED = { ok: true, pending: 'stalled' } as const;

/** What a play is of, across ids: the feed and the pages key one episode apart */
const whatOf = ({ episode, key, season, series, title }: DisneyTitle) => {
  if (season === undefined) {
    return `film|${title.toLowerCase()}`;
  }
  return series
    ? `${series.toLowerCase()}|${season}|${episode ?? title.toLowerCase()}`
    : key;
};

/**
 * Names the series of dated episodes found without it (on Home or a hub),
 * one page per series. A page that can't be read now fails the run, so no
 * play is lost to a busy moment.
 */
const nameSeries = async (
  session: DisneySession,
  dated: ReadonlyArray<Dated>,
  pace: () => Promise<void>,
  hasTime: () => boolean,
): Promise<
  | Readonly<{ named: ReadonlyArray<Dated>; ok: true }>
  | typeof STALLED
  | ReadFailure
> => {
  const missing = [
    ...new Set(
      dated.flatMap(({ title }) =>
        title.season !== undefined && !title.series && title.seriesId
          ? [title.seriesId]
          : [],
      ),
    ),
  ];
  const names = new Map<string, string>();
  for (const seriesId of missing) {
    if (!hasTime()) {
      return STALLED;
    }
    await pace();
    const read = await seriesNameOf(session, seriesId);
    if (!read.ok) {
      return read;
    }
    if (read.name) {
      names.set(seriesId, read.name);
    }
  }
  const named = dated.map((play) => {
    const name = play.title.seriesId && names.get(play.title.seriesId);
    return !play.title.series && name
      ? { ...play, title: { ...play.title, series: name } }
      : play;
  });
  return { named, ok: true };
};

/**
 * The feed's plays the catalogue doesn't already date. Only the feed's are
 * dropped: two catalogue titles may share a name (two films called
 * The Glass Orchard), and each has its own pid.
 */
const distinct = (
  plays: ReadonlyArray<Dated>,
  isCatalogue: (play: Dated) => boolean,
): Dated[] => {
  const seen = new Set(
    plays.filter(isCatalogue).map(({ title }) => whatOf(title)),
  );
  return plays.filter((play) => {
    if (isCatalogue(play)) {
      return true;
    }
    const what = whatOf(play.title);
    if (seen.has(what)) {
      return false;
    }
    seen.add(what);
    return true;
  });
};

const entriesOf = (
  dated: ReadonlyArray<Dated>,
):
  | Readonly<{ entries: ReadonlyArray<HistoryEntry>; ok: true }>
  | ReadFailure => {
  let rows = 0;
  let episodes = 0;
  let nameless = 0;
  const entries = playsOf(dated).flatMap(
    ({ finished, title, watchedAt }): HistoryEntry[] => {
      const { key } = title;
      if (title.season === undefined) {
        // A film is counted, never written; an unfinished one is nothing
        return finished ? [{ key, row: null, watchedAt }] : [];
      }
      episodes += 1;
      const row = disneyRow(
        {
          episode: title.episode ?? null,
          season: title.season,
          series: title.series ?? null,
          title: title.title,
        },
        rows,
        watchedAt,
      );
      if (!row) {
        nameless += 1;
        return [];
      }
      rows += 1;
      return finished
        ? [{ key, row, watchedAt }]
        : [{ key, row, unfinished: true, watchedAt }];
    },
  );
  if (noneNamed(episodes, nameless)) {
    return readFailure('changed');
  }
  if (nameless > 0) {
    console.warn(
      `[${LABEL}] ${nameless} plays left out: no series could be named`,
    );
  }
  return { entries, ok: true };
};

/**
 * The feed's series, asked about whole: it points at the episode up next,
 * not the ones just finished. Its page id as the series' own id was never
 * measured, so each item is also placed by its pid and its series' name
 */
const watchingSeries = (
  items: ReadonlyArray<Readonly<{ pid: string; title: DisneyTitle }>>,
  titles: ReadonlyMap<string, Readonly<{ entry: DisneyTitle }>>,
): ReadonlySet<string> => {
  const named = new Map<string, Set<string>>();
  for (const { entry } of titles.values()) {
    if (entry.series && entry.seriesId) {
      const name = entry.series.toLowerCase();
      named.set(name, (named.get(name) ?? new Set()).add(entry.seriesId));
    }
  }
  const series = new Set<string>();
  for (const { pid, title } of items) {
    for (const id of [
      title.seriesId,
      titles.get(pid)?.entry.seriesId,
      ...(title.series ? (named.get(title.series.toLowerCase()) ?? []) : []),
    ]) {
      if (id) {
        series.add(id);
      }
    }
  }
  return series;
};

export const sweep = async ({
  hasTime,
  pace,
  plan,
  profileId,
  session,
}: Readonly<{
  hasTime: () => boolean;
  pace: () => Promise<void>;
  plan: SweepPlan;
  profileId: string;
  session: DisneySession;
}>): Promise<SweepRead<HistoryEntry>> => {
  const catalogue = await prepareDisneyCatalogue({
    builder: profileId,
    hasTime,
    now: Date.now(),
    pace,
    session,
  });
  if (!catalogue.ok) {
    return catalogue;
  }
  if ('pending' in catalogue) {
    return { ok: true, pending: 'listed' };
  }
  if (!hasTime()) {
    return STALLED;
  }
  await pace();
  const feed = await readContinueWatching(session);
  if (!feed.ok) {
    return feed;
  }
  const titles = new Map(
    [...catalogue.titles].map(([pid, { entry }]) => [pid, entry]),
  );
  for (const item of feed.items) {
    if (!titles.has(item.pid)) {
      titles.set(item.pid, item.title);
    }
  }
  const asked = candidatesOf(
    [...catalogue.titles.values()],
    ({ seriesId }) => seriesId,
    plan,
    watchingSeries(feed.items, catalogue.titles),
    LABEL,
  ).map(({ pid }) => pid);
  const states = await readStates(
    session,
    [
      ...new Set([
        ...asked,
        ...feed.items
          .map(({ pid }) => pid)
          .filter((pid) => catalogue.titles.has(pid)),
      ]),
    ],
    pace,
    hasTime,
  );
  if (!states.ok || 'outOfTime' in states) {
    return states.ok ? STALLED : states;
  }
  const feedIds = feed.items
    .map(({ pid }) => pid)
    .filter((pid) => !catalogue.titles.has(pid));
  const feedStates = await readFeedStates(session, feedIds, pace, hasTime);
  if (!feedStates.ok || 'outOfTime' in feedStates) {
    return feedStates.ok ? STALLED : feedStates;
  }
  const datedOf = (dated: States['dated']) =>
    [...dated].flatMap(([pid, state]): Dated[] => {
      const title = titles.get(pid);
      return title ? [{ state, title }] : [];
    });
  // The feed's own date only for a play no state dates: it runs late
  const fromFeed = feed.items.flatMap(({ pid, state, title }): Dated[] =>
    state && !states.dated.has(pid) && !feedStates.dated.has(pid)
      ? [{ state, title }]
      : [],
  );
  const named = await nameSeries(
    session,
    [...datedOf(states.dated), ...datedOf(feedStates.dated), ...fromFeed],
    pace,
    hasTime,
  );
  if (!named.ok || 'pending' in named) {
    return named;
  }
  const read = entriesOf(
    distinct(named.named, ({ title }) => states.dated.has(title.pid)),
  );
  return read.ok
    ? {
        invalid: states.invalid + feedStates.invalid + feed.invalid,
        items: read.entries,
        ok: true,
        shows: showsPlayed(
          named.named,
          ({ title }) => title.seriesId,
          ({ state }) => state.watchedAt,
        ),
      }
    : read;
};
