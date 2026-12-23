import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import type {
  NewRelease,
  NewThisWeek,
  SeriesFacts,
  TvSeries,
} from '@tvseri.es/schemas';
import { addDaysUtc, todayUtc } from '@tvseri.es/utils';
import { readDayBuild } from '@/lib/db/cache/readThroughDay';
import { detectDominantColorsFromImages } from '@/lib/detectDominantColorFromImage';
import { getSeriesFactsReport } from '@/lib/seriesFacts';
import { fetchGenresForTvSeries } from '@/lib/tmdb/reference';
import { mapSettledPartial } from '@/utils/limit';
import { withTitleTreatment } from './artwork';
import { discoverWindow } from './discoverWindow';
import { withGenreNames } from './pickItems';
import {
  isDrawable,
  mostPopularDrawable,
  releaseFacts,
  servicesFirst,
} from './weekRelease';

/**
 * The week: today and the 7 UTC days before it, so a premiere on the same
 * weekday last week still counts; nothing after today
 */
const WINDOW_DAYS = 7;
const MAX_ITEMS = 12;
/** Returning shows looked at for a season premiere: discover's first page */
const MAX_DETAILS = 20;

type Week = Readonly<{ end: string; start: string }>;

const weekUpTo = (today: string): Week => ({
  end: today,
  start: addDaysUtc(today, -WINDOW_DAYS),
});

const inWeek = (date: string, week: Week) =>
  date !== '' && date >= week.start && date <= week.end;

/**
 * The number of the season that premiered in the week (its first episode's
 * date, TMDB's season `air_date`), the latest when two did; undefined
 * for a show mid-season or between seasons
 */
const seasonPremiereIn = (
  facts: Pick<SeriesFacts, 'seasons'>,
  week: Week,
): number | undefined =>
  facts.seasons
    .filter((entry) => inWeek(entry.airDate.slice(0, 10), week))
    .sort((a, b) => b.seasonNumber - a.seasonNumber)[0]?.seasonNumber;

type Draft = Readonly<{ seasonNumber: number; series: TvSeries }>;

/** Best effort: a tile without a colour has a near-black shade */
const withColor = (
  series: TvSeries,
  colors: ReadonlyMap<string, string>,
): TvSeries => {
  const color = series.backdropPath && colors.get(series.backdropPath);
  return color ? { ...series, backdropColor: color } : series;
};

const compute = async (
  today: string,
): Promise<Readonly<{ failed: number; items: ReadonlyArray<NewRelease> }>> => {
  const week = weekUpTo(today);

  // Discover names genres by id only; the list is stored a month and needs
  // nothing below, so it loads alongside discover and the facts
  const genresRead = fetchGenresForTvSeries().then(
    (genres) => ({ failed: 0, genres }),
    () => ({ failed: 1, genres: [] }),
  );

  // Premieres' reads with the window turned backwards: new series, and the
  // shows with an episode in the week (some of them started a season)
  const discovered = await discoverWindow({ ...week, airingPages: 1 });

  // Which season a returning show is on comes from the shared series facts
  // (stored a day per show, so other builds and views pay for them too)
  const returning = discovered.airing.filter(isDrawable).slice(0, MAX_DETAILS);
  const returningFacts = await getSeriesFactsReport(
    returning.map((series) => series.id),
  );
  const seasons = returning.flatMap((series): ReadonlyArray<Draft> => {
    const facts = returningFacts.facts.get(series.id);
    const seasonNumber = facts && seasonPremiereIn(facts, week);
    return seasonNumber ? [{ seasonNumber, series }] : [];
  });

  const drafts = mostPopularDrawable(
    [...discovered.newSeries, ...seasons],
    MAX_ITEMS,
  );

  // A new series' facts only say more about a tile that is there already:
  // read for the ones drawn, and a failed read never costs the tile
  const [newFacts, colors, { failed: genresFailed, genres }] =
    await Promise.all([
      getSeriesFactsReport(
        drafts
          .map(({ series }) => series.id)
          .filter((id) => !returningFacts.facts.has(id)),
      ),
      detectDominantColorsFromImages({
        paths: drafts.flatMap(({ series }) => series.backdropPath || []),
        size: 'w780',
      }),
      genresRead,
    ]);
  const now = Date.now();
  // The logo is optional: without one the tile writes the title
  const enriched = await mapSettledPartial(
    drafts,
    async ({ seasonNumber, series }): Promise<NewRelease> => ({
      ...releaseFacts(
        returningFacts.facts.get(series.id) ?? newFacts.facts.get(series.id),
        seasonNumber,
        now,
      ),
      seasonNumber,
      series: withColor(
        withGenreNames(await withTitleTreatment(series), genres),
        colors,
      ),
    }),
  );

  return {
    failed:
      discovered.failed +
      returningFacts.failed.size +
      newFacts.failed.size +
      genresFailed +
      enriched.failed,
    items: servicesFirst(enriched.values),
  };
};

type Cached = Readonly<{ partial: boolean; result: NewThisWeek }>;

/**
 * Built on read once a day (Cache table, 24 h; 1 h when a lookup failed, so
 * a partial list is replaced soon), as a day build: yesterday's list stands
 * in while today's is built or when it can't be (TMDB down), served as
 * partial so the CDN keeps it briefly.
 */
export const fetchNewThisWeekWithStatus = (
  today = todayUtc(),
): Promise<Cached> =>
  readDayBuild<Cached>({
    day: today,
    key: (day) => `new-this-week:v${HOME_BUILDS_VERSION}:${day}`,
    load: async () => {
      const { failed, items } = await compute(today);
      return { partial: failed > 0, result: { date: today, items } };
    },
  });
