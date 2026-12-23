import {
  BINGE_WALL_KEYS,
  type BingeSeries,
  type BingeWall,
  type BingeWalls,
  type TvSeries,
} from '@tvseri.es/schemas';
import { isStopped, rotationIndex, upNextStates } from '@tvseri.es/utils';

import { getShows } from '@/lib/catalogue';
import { readThroughMany } from '@/lib/db/cache/readThrough';
import { DAY_BUILD_TTL } from '@/lib/db/cache/readThroughDay';
import { getAllSeriesPrefs } from '@/lib/db/prefs';
import { candidatesOf } from '@/lib/duration';
import { STORIES_ONLY } from '@/lib/duration/buckets';
import { readInProgress, readWatchlist } from '@/lib/followed';
import { analyzeTracked } from '@/lib/overview';
import { readShowItems } from '@/lib/rollups';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';

import {
  everyonesFits,
  membersFits,
  type PlacedFit,
  restOfSeason,
} from './bingeFits';
import { type MomentOfDay, readMomentOfDay } from './momentOfDay';

/**
 * What to binge: the series that fit an evening, a weekend, a month or a
 * season. Both answers offer more than a wall draws, and may offer a series
 * on two walls: Home gives each one place (`composeBingeWalls`), below what
 * its rows above already draw.
 */

/** The most voted series rated 7.5 and up: ones people know and finish */
const WELL_LOVED = {
  ...STORIES_ONLY,
  sort_by: 'vote_count.desc',
  'vote_average.gte': 7.5,
  'vote_count.gte': 500,
} as const;
const POOL_PAGES = [1, 2, 3, 4, 5];

/** A wall draws up to four: the rest stand in for what Home draws above it */
const EVERYONES_PER_WALL = 10;
const MEMBERS_PER_WALL = 6;

type Candidate = PlacedFit & Readonly<{ id: number }>;

const pictureOf = (series: TvSeries): BingeSeries | null =>
  series.backdropImage
    ? {
        backdropColor: series.backdropColor,
        backdropImage: series.backdropImage,
        genres: series.genres,
        id: series.id,
        posterImage: series.posterImage,
        slug: series.slug,
        title: series.title,
        ...(series.titleTreatmentImage && {
          titleTreatmentAspectRatio: series.titleTreatmentAspectRatio,
          titleTreatmentImage: series.titleTreatmentImage,
        }),
      }
    : null;

/**
 * The series as the wall draws them (the admins' picks of art over TMDB's,
 * as everywhere), stored a day each and shared by every member's wall and
 * everyone's; null without a backdrop
 */
const readPictures = (ids: ReadonlyArray<number>) =>
  readThroughMany([...new Set(ids)], {
    concurrency: TMDB_CONCURRENCY,
    failures: 'tolerate',
    key: (id) => `binge-picture:v1:${id}`,
    load: async (id) => {
      const [series] = await getShows([id], { artwork: true, colour: true });
      return series ? pictureOf(series) : null;
    },
    ttl: DAY_BUILD_TTL,
  });

/** The first `limit` for each wall, with their pictures; a wall with none is left out */
const wallsFrom = async (
  candidates: ReadonlyArray<Candidate>,
  limit: number,
): Promise<Readonly<{ missing: number; walls: ReadonlyArray<BingeWall> }>> => {
  const chosen = BINGE_WALL_KEYS.map((key) => ({
    fits: candidates.filter((each) => each.key === key).slice(0, limit),
    key,
  }));
  const ids = new Set(chosen.flatMap(({ fits }) => fits.map(({ id }) => id)));
  const pictures = await readPictures([...ids]);
  return {
    missing: ids.size - pictures.size,
    walls: chosen
      .map(
        ({ fits, key }): BingeWall => ({
          key,
          picks: fits.flatMap(({ fit, id }) => {
            const series = pictures.get(id);
            return series ? [{ ...fit, series }] : [];
          }),
        }),
      )
      .filter(({ picks }) => picks.length > 0),
  };
};

/** From a different start each day, date-pure */
const fromTheDay = <T>(
  items: ReadonlyArray<T>,
  date: string,
): ReadonlyArray<T> => {
  const start = rotationIndex(date, items.length, 'binge-wall');
  return [...items.slice(start), ...items.slice(0, start)];
};

/** Everyone's walls of the day, a day build (`readMomentOfDay`) */
export const fetchBingeWalls = (
  date: string,
): Promise<MomentOfDay<BingeWalls>> =>
  readMomentOfDay({
    build: async (report) => {
      const pool = await candidatesOf(WELL_LOVED, POOL_PAGES);
      const now = Date.now();
      const { missing, walls } = await wallsFrom(
        fromTheDay(pool.facts, date).flatMap((facts) =>
          facts.backdropPath
            ? everyonesFits(facts, now).map((fit) => ({ ...fit, id: facts.id }))
            : [],
        ),
        EVERYONES_PER_WALL,
      );
      report(pool.failed + missing);
      return walls.length > 0 ? { date, walls } : undefined;
    },
    date,
    slot: 'binge-wall',
  });

/**
 * A member's own: what is left of the seasons they're in, in Up next's
 * order, then what they saved, from a different start each day so a long
 * watchlist gets its turn. The facts, prefs and summaries are the ones the
 * overview reads, by the same rules.
 */
export const membersBingeWalls = async (
  userId: string,
  date: string,
  now: number,
): Promise<BingeWalls> => {
  const [inProgress, watchlist] = await Promise.all([
    readInProgress(userId),
    readWatchlist(userId),
  ]);
  const trackedIds = inProgress.map(({ id }) => id);
  const [facts, prefs, watched] = await Promise.all([
    getSeriesFacts([...trackedIds, ...watchlist.map(({ id }) => id)]),
    getAllSeriesPrefs(userId),
    readShowItems(userId, trackedIds),
  ]);

  const watching = upNextStates(
    analyzeTracked(inProgress, { facts, prefs, watched }, now),
  ).flatMap((state): ReadonlyArray<Candidate> => {
    const rest = restOfSeason(state);
    return rest ? [{ ...rest, id: state.facts.id }] : [];
  });
  const saved = fromTheDay(watchlist, date).flatMap(
    ({ id }): ReadonlyArray<Candidate> => {
      const seriesFacts = facts.get(id);
      return seriesFacts && !isStopped(prefs.get(id))
        ? membersFits(seriesFacts, now).map((fit) => ({ ...fit, id }))
        : [];
    },
  );

  const { walls } = await wallsFrom([...watching, ...saved], MEMBERS_PER_WALL);
  return { date, walls };
};
