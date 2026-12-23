import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import {
  BINGE_WALL_KEYS,
  type BingeSeries,
  type BingeWall,
  type BingeWallKey,
  type BingeWalls,
  type TvSeries,
} from '@tvseri.es/schemas';
import { isStopped, rotatedForDay, upNextStates } from '@tvseri.es/utils';

import { getShows } from '@/lib/catalogue';
import { readThroughMany } from '@/lib/db/cache/readThrough';
import { DAY_BUILD_TTL, readDayBuild } from '@/lib/db/cache/readThroughDay';
import { getAllSeriesPrefs } from '@/lib/db/prefs';
import { candidatesOf } from '@/lib/duration';
import { STORIES_ONLY } from '@/lib/duration/buckets';
import { readInProgress, readWatchlist } from '@/lib/followed';
import { analyzeTracked } from '@/lib/overview';
import { readPreferredImages } from '@/lib/preferredBackdrops';
import { readShowItems } from '@/lib/rollups';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { withTmdbCap } from '@/lib/upstream/requestCap';
import { PARTIAL_TTL } from '@/utils/cacheHeader';

import {
  type BingeFit,
  everyonesFits,
  membersFits,
  type PlacedFit,
  restOfSeason,
} from './bingeFits';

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
} as const;
const POOL_PAGES = [1, 2, 3, 4, 5];

/** A wall draws up to four: the rest stand in for what Home draws above it */
const EVERYONES_PER_WALL = 10;
const MEMBERS_PER_WALL = 6;

/** A long watchlist takes turns: this many of it are looked at a day */
const SAVED_A_DAY = 40;
/** Real TMDB calls one member's read may spend on facts not stored yet */
const MAX_FACTS_CALLS = 20;

const ROTATION_SALT = 'binge-wall';

type Candidate = PlacedFit & Readonly<{ id: number }>;

/** What a day build keeps of a wall: the series on it, without their art */
type PlannedWall = Readonly<{
  fits: ReadonlyArray<BingeFit & Readonly<{ id: number }>>;
  key: BingeWallKey;
}>;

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
 * everyone's; null without a backdrop. The pick is in the key, so a new one
 * shows with the next answer, not with tomorrow's.
 */
const readPictures = async (ids: ReadonlyArray<number>) => {
  const picks = await readPreferredImages(ids);
  return readThroughMany(ids, {
    concurrency: TMDB_CONCURRENCY,
    failures: 'tolerate',
    key: (id) => {
      const pick = picks.get(id);
      const art = pick
        ? [
            pick.backdropImagePath,
            pick.backdropColor,
            pick.titleTreatment ?? pick.titleTreatmentImagePath,
          ].join('|')
        : 'tmdb';
      return `binge-picture:v2:${id}:${art}`;
    },
    load: async (id) => {
      const [series] = await getShows([id], {
        artwork: true,
        colour: true,
        textlessPoster: true,
      });
      return series ? pictureOf(series) : null;
    },
    ttl: DAY_BUILD_TTL,
  });
};

/** The first `limit` for each wall; a wall with none is left out */
const planWalls = (
  candidates: ReadonlyArray<Candidate>,
  limit: number,
): ReadonlyArray<PlannedWall> =>
  BINGE_WALL_KEYS.map((key) => ({
    fits: candidates
      .filter((each) => each.key === key)
      .slice(0, limit)
      .map(({ fit, id }) => ({ ...fit, id })),
    key,
  })).filter(({ fits }) => fits.length > 0);

const drawWalls = async (
  planned: ReadonlyArray<PlannedWall>,
): Promise<Readonly<{ missing: number; walls: ReadonlyArray<BingeWall> }>> => {
  const ids = [
    ...new Set(planned.flatMap(({ fits }) => fits.map(({ id }) => id))),
  ];
  const pictures = await readPictures(ids);
  return {
    missing: ids.length - pictures.size,
    walls: planned
      .map(
        ({ fits, key }): BingeWall => ({
          key,
          picks: fits.flatMap(({ id, ...fit }) => {
            const series = pictures.get(id);
            return series ? [{ ...fit, series }] : [];
          }),
        }),
      )
      .filter(({ picks }) => picks.length > 0),
  };
};

/**
 * Series with a poster for a tall tile first: a backdrop cut to one can lose
 * half a face, and there are more series here than a wall draws
 */
const posterFirst = ({ key, picks }: BingeWall): BingeWall => ({
  key,
  picks: [
    ...picks.filter(({ series }) => series.posterImage),
    ...picks.filter(({ series }) => !series.posterImage),
  ],
});

/** `result` is undefined when nothing fits; `partial`: lookups failed */
type Build<T> = Readonly<{ partial: boolean; result: T | undefined }>;

/**
 * Which series are on everyone's walls, made once per day (Cache table, 24 h;
 * 1 h when lookups failed on the way; nothing built is never stored, so the
 * next read tries again). Yesterday's stands in while today's is built or when
 * it can't be, as `partial`. The key's version is shared with the web's request
 * URL (`HOME_BUILDS_VERSION`).
 */
const readPlannedWalls = (date: string) =>
  readDayBuild<
    Build<Readonly<{ date: string; planned: ReturnType<typeof planWalls> }>>
  >({
    day: date,
    key: (day) => `home:binge-wall:v${HOME_BUILDS_VERSION}:${day}`,
    load: async () => {
      const pool = await candidatesOf(WELL_LOVED, POOL_PAGES);
      const now = Date.now();
      const planned = planWalls(
        rotatedForDay(pool.facts, date, ROTATION_SALT).flatMap((facts) =>
          facts.backdropPath
            ? everyonesFits(facts, now).map((fit) => ({ ...fit, id: facts.id }))
            : [],
        ),
        EVERYONES_PER_WALL,
      );
      return {
        partial: pool.failed > 0,
        result: planned.length > 0 ? { date, planned } : undefined,
      };
    },
    ttl: ({ partial, result }) =>
      result ? (partial ? PARTIAL_TTL : DAY_BUILD_TTL) : false,
  });

/** Everyone's walls of the day: a day build, its art read with each answer */
export const fetchBingeWalls = async (
  date: string,
): Promise<Build<BingeWalls>> => {
  const { partial, result } = await readPlannedWalls(date);
  if (!result) {
    return { partial, result };
  }
  const { missing, walls } = await drawWalls(result.planned);
  return {
    partial: partial || missing > 0,
    result:
      walls.length > 0
        ? { date: result.date, walls: walls.map(posterFirst) }
        : undefined,
  };
};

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
  const savedIds = rotatedForDay(watchlist, date, ROTATION_SALT)
    .slice(0, SAVED_A_DAY)
    .map(({ id }) => id);
  const [facts, prefs, watched] = await Promise.all([
    withTmdbCap(MAX_FACTS_CALLS, () =>
      getSeriesFacts([...trackedIds, ...savedIds]),
    ),
    getAllSeriesPrefs(userId),
    readShowItems(userId, trackedIds),
  ]);

  const watching = upNextStates(
    analyzeTracked(inProgress, { facts, prefs, watched }, now),
  ).flatMap((state): ReadonlyArray<Candidate> => {
    const rest = restOfSeason(state);
    return rest ? [{ ...rest, id: state.facts.id }] : [];
  });
  const saved = savedIds.flatMap((id): ReadonlyArray<Candidate> => {
    const seriesFacts = facts.get(id);
    return seriesFacts && !isStopped(prefs.get(id))
      ? membersFits(seriesFacts, now).map((fit) => ({ ...fit, id }))
      : [];
  });

  const { walls } = await drawWalls(
    planWalls([...watching, ...saved], MEMBERS_PER_WALL),
  );
  return { date, walls };
};
