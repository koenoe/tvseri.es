import type {
  ListItem,
  NoDateYetItem,
  SeriesFacts,
  WaitingFor,
  WaitingForItem,
} from '@tvseri.es/schemas';
import {
  byExpectedReturn,
  daysBetweenUtc,
  isOver,
  todayUtc,
} from '@tvseri.es/utils';
import { getAllListItems } from '@/lib/db/list';
import { episodeKindOf } from '@/lib/episodeKind';
import { type Renewal, renewalOfFacts } from '@/lib/nextSeason';
import { getSeriesFacts } from '@/lib/seriesFacts';

type Waiting = Readonly<{
  /** Coming up's: dated first, then the renewed ones, as No date yet orders them */
  waitingFor: WaitingFor;
  /** The calendar's No date yet: the renewed ones with their estimates */
  noDateYet: ReadonlyArray<NoDateYetItem>;
}>;

/**
 * What each finished show is waiting for, from TMDB's current state: a dated
 * next episode or season premiere (countdown), or renewed without a date.
 * Ended and cancelled shows are left out. No history: "renewed" is just
 * "returning, no date". Dated shows come first, soonest first; the renewed
 * ones follow by when they are probably back (`returnOutlook`), the same
 * estimate the calendar words, so its order and words can't disagree.
 */
const buildWaitingFor = (
  finished: ReadonlyArray<ListItem>,
  facts: ReadonlyMap<number, SeriesFacts>,
  favourites: ReadonlySet<number>,
  now: number,
): Waiting => {
  const today = todayUtc(now);
  const dated: WaitingForItem[] = [];
  const renewed: NoDateYetItem[] = [];

  for (const show of finished) {
    const showFacts = facts.get(show.id);
    if (!showFacts) continue;
    if (isOver(showFacts)) continue;

    const next = showFacts.nextEpisodeToAir;
    const base = {
      ...(show.createdAt && { finishedAt: show.createdAt }),
      posterImage: show.posterImage ?? '',
      seriesId: show.id,
      slug: show.slug,
      title: show.title,
    };

    if (next?.airDate) {
      dated.push({
        ...base,
        daysToGo: Math.max(0, daysBetweenUtc(today, next.airDate)),
        nextDate: next.airDate,
        nextEpisode: next.episodeNumber,
        nextKind: episodeKindOf(next, showFacts.seasons),
        nextSeason: next.seasonNumber,
        state: 'dated',
      });
      continue;
    }
    const renewal = renewalOfFacts(showFacts, now) ?? NOTHING_STARTED;
    if ('date' in renewal) {
      // TMDB dates the coming season but not yet its first episode
      dated.push({
        ...base,
        daysToGo: Math.max(0, daysBetweenUtc(today, renewal.date)),
        nextDate: renewal.date,
        nextEpisode: renewal.episode,
        nextKind: 'season-premiere',
        nextSeason: renewal.season,
        state: 'dated',
      });
      continue;
    }
    const lastAired = showFacts.lastEpisodeToAir?.airDate;
    renewed.push({
      ...base,
      estimate: renewal.estimate,
      ...(lastAired && { lastAired }),
      ...(renewal.listedEpisodes && { listedEpisodes: renewal.listedEpisodes }),
      nextSeason: renewal.season,
      ...(renewal.resumes && { resumes: true }),
      state: 'renewed',
    });
  }

  dated.sort((a, b) => (a.nextDate ?? '').localeCompare(b.nextDate ?? ''));
  const noDateYet = byExpectedReturn(
    renewed.map((item) => ({
      estimate: item.estimate,
      favourite: favourites.has(item.seriesId),
      finishedAt: item.finishedAt,
      item,
    })),
    now,
  ).map(({ item }) => item);

  return {
    noDateYet,
    // Coming up never words an estimate: its items leave it out
    waitingFor: {
      items: [
        ...dated,
        ...noDateYet.map(
          ({ estimate: _estimate, resumes: _resumes, ...item }) => item,
        ),
      ],
    },
  };
};

/** A finished show none of whose seasons has started (TMDB's odd cases): its first is coming */
const NOTHING_STARTED: Renewal = { estimate: null, resumes: false, season: 1 };

// Finished shows looked at, most recently finished first (facts cost a TMDB
// call each on a cold cache); RESUMING_SOON and Up to date shows are always
// included
const MAX_FINISHED = 150;

/**
 * The viewer's caught-up shows that come back (Coming up's returns): Up to
 * date, and Finished ones from before it (`isOver` decides those), with the
 * facts read for them (the calendar's season reads). `finishedAt` is when
 * the viewer caught up.
 */
export const readWaitingFor = async (
  userId: string,
  now: number,
): Promise<Waiting & Readonly<{ facts: ReadonlyMap<number, SeriesFacts> }>> => {
  // Favourites break ties in No date yet: read beside the others, so no
  // extra round trip (a curated list, short next to Finished)
  const [upToDate, watched, resuming, favourites] = await Promise.all([
    getAllListItems({ listId: 'UP_TO_DATE', sortDirection: 'desc', userId }),
    getAllListItems({ listId: 'WATCHED', sortDirection: 'desc', userId }),
    getAllListItems({ listId: 'RESUMING_SOON', userId }),
    getAllListItems({ listId: 'FAVORITES', userId }),
  ]);

  const finished = [...resuming, ...upToDate, ...watched]
    .filter(
      (item, index, all) => all.findIndex((x) => x.id === item.id) === index,
    )
    .slice(0, Math.max(MAX_FINISHED, resuming.length + upToDate.length));
  // the caught-up item's own date: Up to date's, else Finished's
  const byId = new Map(
    [...watched, ...upToDate].map((item) => [item.id, item]),
  );

  const facts = await getSeriesFacts(finished.map((item) => item.id));

  return {
    facts,
    ...buildWaitingFor(
      finished.map((item) => byId.get(item.id) ?? item),
      facts,
      new Set(favourites.map((item) => item.id)),
      now,
    ),
  };
};
