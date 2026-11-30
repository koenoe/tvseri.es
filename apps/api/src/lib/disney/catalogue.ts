import {
  type CatalogueStep,
  DAY,
  type Listed,
  prepareCatalogue,
} from '@/lib/connections/catalogue';
import { readFailure } from '@/lib/connections/http';
import { MAX_FAILED_LOOKUPS, type ReadFailure } from '@/lib/connections/reader';

import { type DisneySession, type Explored, exploreGet } from './client';
import {
  type DisneyTitle,
  emptySeasonsOn,
  isPage,
  isSeason,
  linksOn,
  navigationOf,
  pageTitleOf,
  seriesOn,
  titlesOn,
} from './titles';

/**
 * Every title id in a Disney+ market, the list `userState` is asked about:
 * Disney+ dates the last play of any title asked, but lists none. Gathered as
 * its web app shows them: the navigation's pages and the collections they
 * link to (about 1,000 tiles a page), then every series the Series page
 * lists, whose page holds every season's episodes (a season it leaves empty
 * is asked for on its own). About 440 requests at one a second, so it's
 * listed over several sync steps into the shared store, and read again whole
 * once a week for new titles.
 */

type Series = Readonly<{ id: string; name: string }>;

type Task =
  | Readonly<{ kind: 'nav' }>
  /** `lists`: the Series page, read for its series, not its tiles */
  | Readonly<{ depth: number; id: string; kind: 'page'; lists?: true }>
  | Readonly<{ id: string; kind: 'series' }>
  | Readonly<{ id: string; kind: 'season'; series: Series }>;

type Work = Readonly<{
  /** Pages and series queued once: a shelf links the same hub many times */
  seen: ReadonlyArray<string>;
  /** Title pages skipped in a row as odd */
  strikes?: number;
  tasks: ReadonlyArray<Task>;
}>;

/**
 * A title's own page (a hub, a series, a season) that answers oddly is
 * skipped, so one page can't hold the market's listing up for good. The
 * navigation and the Series page can't be skipped, and nor can a signed-out
 * session or an outage: those are tried again.
 */
const isTitlesOwn = (task: Task, failure: ReadFailure) =>
  task.kind !== 'nav' &&
  !(task.kind === 'page' && task.lists) &&
  failure.reason !== 'signed-out' &&
  failure.reason !== 'unavailable';

const WEEK = 7 * DAY;

/** How far from the navigation to follow the collections pages link to */
const LINK_DEPTH = 2;

/** The web app's own; 50 tiles a shelf */
const PAGE_QUERY = {
  disableSmartFocus: 'true',
  enhancedContainersLimit: '50',
  limit: '50',
};
/** Every episode of a season in one answer */
const SEASON_QUERY = { limit: '60' };

type Read = Readonly<{
  entries: ReadonlyArray<DisneyTitle>;
  /** Asked before the rest: a series' seasons finish with it */
  first?: ReadonlyArray<Task>;
  /** Asked after the rest */
  later?: ReadonlyArray<Task>;
}>;

const SKIP: Read = { entries: [] };

/** A page or season gone is one title withdrawn; an answer in another shape is a changed API */
const bodyOf = (
  read: Explored,
  isShaped: (body: unknown) => boolean,
): Readonly<{ body: unknown }> | 'skip' | ReadFailure => {
  if (!read.ok) {
    return read;
  }
  if ('missing' in read) {
    return 'skip';
  }
  return isShaped(read.body) ? { body: read.body } : readFailure('changed');
};

const readTask = async (
  session: DisneySession,
  task: Task,
  seen: ReadonlySet<string>,
): Promise<Read | ReadFailure> => {
  if (task.kind === 'nav') {
    const read = bodyOf(
      await exploreGet(session, 'v1.21/globalNav'),
      () => true,
    );
    if (read === 'skip') {
      return readFailure('changed');
    }
    if ('ok' in read) {
      return read;
    }
    const { pages, seriesPage } = navigationOf(read.body);
    // Without the Series page no series is opened, and every episode
    // would read as never played
    if (!seriesPage) {
      return readFailure('changed');
    }
    return {
      entries: [],
      later: pages.map((id) => ({
        depth: 0,
        id,
        kind: 'page' as const,
        ...(id === seriesPage && { lists: true as const }),
      })),
    };
  }
  if (task.kind === 'season') {
    const read = bodyOf(
      await exploreGet(session, `v1.21/season/${task.id}`, SEASON_QUERY),
      isSeason,
    );
    if (read === 'skip') {
      return SKIP;
    }
    return 'ok' in read ? read : { entries: titlesOn(read.body, task.series) };
  }
  const pageId = task.kind === 'series' ? `entity-${task.id}` : task.id;
  const read = bodyOf(
    await exploreGet(session, `v1.21/page/${pageId}`, PAGE_QUERY),
    isPage,
  );
  if (read === 'skip') {
    return SKIP;
  }
  if ('ok' in read) {
    return read;
  }
  if (task.kind === 'series') {
    const name = pageTitleOf(read.body);
    if (!name) {
      return readFailure('changed');
    }
    const series = { id: task.id, name };
    return {
      entries: titlesOn(read.body, series),
      first: emptySeasonsOn(read.body).map((id) => ({
        id,
        kind: 'season' as const,
        series,
      })),
    };
  }
  if (task.lists) {
    const series = seriesOn(read.body);
    if (series.length === 0) {
      return readFailure('changed');
    }
    return {
      entries: [],
      later: series
        .filter(({ id }) => !seen.has(`series:${id}`))
        .map(({ id }) => ({ id, kind: 'series' as const })),
    };
  }
  return {
    entries: titlesOn(read.body),
    later:
      task.depth < LINK_DEPTH
        ? linksOn(read.body)
            .filter((id) => !seen.has(id))
            .map((id) => ({ depth: task.depth + 1, id, kind: 'page' as const }))
        : [],
  };
};

const seenKey = (task: Task) =>
  task.kind === 'series' ? `series:${task.id}` : 'id' in task ? task.id : '';

const stepOf =
  (
    session: DisneySession,
    pace: () => Promise<void>,
  ): CatalogueStep<Work, DisneyTitle> =>
  async ({ seen, strikes = 0, tasks }) => {
    const [task, ...rest] = tasks;
    if (!task) {
      return { entries: [], work: null };
    }
    await pace();
    const known = new Set(seen);
    const read = await readTask(session, task, known);
    const skipped = 'ok' in read && isTitlesOwn(task, read);
    if ('ok' in read && !skipped) {
      return read;
    }
    if (skipped && strikes + 1 >= MAX_FAILED_LOOKUPS) {
      // Odd page after odd page: the pages changed, not one title
      return readFailure('changed');
    }
    const { entries, first = [], later = [] } = 'ok' in read ? SKIP : read;
    for (const each of [...first, ...later]) {
      known.add(seenKey(each));
    }
    const left = [...first, ...rest, ...later];
    return {
      entries,
      work:
        left.length > 0
          ? {
              seen: [...known],
              strikes: skipped ? strikes + 1 : 0,
              tasks: left,
            }
          : null,
    };
  };

/**
 * A series' name from its own page, for an episode the catalogue found on a
 * hub. Null when the page is gone, odd or doesn't say.
 */
export const seriesNameOf = async (
  session: DisneySession,
  seriesId: string,
): Promise<Readonly<{ name: string | null; ok: true }> | ReadFailure> => {
  const read = bodyOf(
    await exploreGet(session, `v1.21/page/entity-${seriesId}`, PAGE_QUERY),
    isPage,
  );
  if (read === 'skip') {
    return { name: null, ok: true };
  }
  if ('ok' in read) {
    // Only a session or an outage holds the run up, as in the listing
    return read.reason === 'signed-out' || read.reason === 'unavailable'
      ? read
      : { name: null, ok: true };
  }
  return { name: pageTitleOf(read.body) ?? null, ok: true };
};

/**
 * One record per pid. A title on a hub and on its series page keeps the
 * series page's: only that one names the series for sure.
 */
const byPid = (
  listed: ReadonlyArray<Listed<DisneyTitle>>,
): ReadonlyMap<string, Listed<DisneyTitle>> => {
  const titles = new Map<string, Listed<DisneyTitle>>();
  for (const each of listed) {
    const known = titles.get(each.entry.pid);
    if (!known || (!known.entry.series && each.entry.series)) {
      titles.set(each.entry.pid, each);
    }
  }
  return titles;
};

type DisneyCatalogue =
  | Readonly<{
      ok: true;
      /** By pid, each with when it was first listed */
      titles: ReadonlyMap<string, Listed<DisneyTitle>>;
    }>
  /** Listed some, or out of time: the next step goes on */
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure;

export const prepareDisneyCatalogue = async ({
  builder,
  hasTime,
  now,
  pace,
  session,
}: Readonly<{
  /** Whose listing this is: each builder keeps its own progress */
  builder: string;
  hasTime: () => boolean;
  now: number;
  pace: () => Promise<void>;
  session: DisneySession;
}>): Promise<DisneyCatalogue> => {
  const prepared = await prepareCatalogue<Work, DisneyTitle>({
    builder,
    // Pages can't say what's new since a date: the whole list, weekly
    freshness: { rebuildAfter: WEEK, refreshAfter: WEEK },
    hasTime,
    keyOf: ({ pid }) => pid,
    name: `disney:catalogue:${session.market}`,
    now,
    restricted: session.kids,
    start: () => ({ seen: [], tasks: [{ kind: 'nav' }] }),
    step: stepOf(session, pace),
  });
  return prepared.ok && 'entries' in prepared
    ? { ok: true, titles: byPid(prepared.entries) }
    : prepared;
};
