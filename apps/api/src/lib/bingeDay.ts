import type { AllOutDay, SeriesFacts } from '@tvseri.es/schemas';
import {
  type BingeDay,
  bingeDayOf,
  previousSeasonCount,
} from '@tvseri.es/utils';

import { seasonEpisodes } from '@/lib/seasonEpisodes';
import { listedSeasonsAt } from '@/lib/seriesFacts/aired';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { withTmdbCap } from '@/lib/upstream/requestCap';
import { createLimiter } from '@/utils/limit';
import { orLeaveOut } from '@/utils/orLeaveOut';

type BingeFacts = Pick<
  SeriesFacts,
  'id' | 'lastEpisodeToAir' | 'nextEpisodeToAir' | 'seasons' | 'status'
>;

/** A season's binge day (`bingeDayOf`) from its episodes and the show's facts */
export const bingeDayFor = (
  facts: BingeFacts,
  season: number,
  episodes: Parameters<typeof bingeDayOf>[0],
): BingeDay | null =>
  bingeDayOf(episodes, {
    previousCount: previousSeasonCount(
      listedSeasonsAt(facts, Date.now()),
      season,
    ),
    status: facts.status,
  });

/**
 * A binge day as a ticket carries it: only once dated ("Weekly until Dec
 * 29", "All 10 out"); undefined otherwise, so the ticket says "Weekly"
 */
export const allOutDayOf = (
  binge: BingeDay | null | undefined,
): AllOutDay | undefined =>
  binge?.date
    ? {
        count: binge.count,
        date: binge.date,
        ...(binge.parts && { parts: binge.parts }),
      }
    : undefined;

/**
 * A season's binge day (`bingeDayFor`), its episodes read through the
 * shared season cache; undefined when the read fails (the caller goes on
 * without it)
 */
export const readBingeDay = async (
  facts: BingeFacts,
  season: number,
): Promise<BingeDay | null | undefined> => {
  const episodes = (
    await orLeaveOut('Binge day: season', () =>
      seasonEpisodes(facts.id, [season]),
    )
  )?.get(season);
  return episodes ? bingeDayFor(facts, season, episodes) : undefined;
};

/** TMDB calls one request's binge days may make (cached reads are free) */
const MAX_BINGE_CALLS = 10;

/** One season to read the binge day of */
type BingeRead = Readonly<{
  facts: BingeFacts;
  season: number;
}>;

export const bingeKey = (seriesId: number, season: number) =>
  `${seriesId}:${season}`;

/**
 * The binge days of a request's seasons (`bingeKey` → day, null for a
 * season with nothing to wait out), all under one cap on TMDB calls and the
 * API's concurrency: a cold profile fills in over a few views. A season
 * whose read fails (or the cap stopped) is absent.
 */
export const readBingeDays = async (
  reads: ReadonlyArray<BingeRead>,
): Promise<ReadonlyMap<string, BingeDay | null>> => {
  const unique = [
    ...new Map(
      reads.map((read) => [bingeKey(read.facts.id, read.season), read]),
    ),
  ];
  const limit = createLimiter(TMDB_CONCURRENCY);
  const found = await withTmdbCap(MAX_BINGE_CALLS, () =>
    Promise.all(
      unique.map(([key, read]) =>
        limit(
          async () =>
            [key, await readBingeDay(read.facts, read.season)] as const,
        ),
      ),
    ),
  );
  return new Map(
    found.flatMap(([key, day]) =>
      day === undefined ? [] : [[key, day] as const],
    ),
  );
};
