import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import type {
  PremiereKind,
  Premieres,
  SeriesFacts,
  TvSeries,
} from '@tvseri.es/schemas';
import {
  addDaysUtc,
  daysBetweenUtc,
  isSeasonPremiere,
  todayUtc,
} from '@tvseri.es/utils';
import { getShow } from '@/lib/catalogue';
import { readDayBuild } from '@/lib/db/cache/readThroughDay';
import { STORIES_ONLY } from '@/lib/duration/buckets';
import { getSeriesFactsReport } from '@/lib/seriesFacts';
import { mapSettledPartial } from '@/utils/limit';
import { discoverWindow } from './discoverWindow';
import { bestKnown, choosePremieres } from './premiereChoice';

const WINDOW_DAYS = 60;

/**
 * Discover can't ask for season premieres, and the first pages of what airs in
 * the window are shows in mid-season. So it is read deep, without the shows
 * that aired in the last eight days (a weekly one always has): half of it by
 * popularity and half by votes, the two shares `bestKnown` ranks by. A series
 * months from its last season isn't popular, however many know it.
 */
const PAGES = Object.freeze({ airingPages: 4, votedPages: 4 });
const ON_AIR_DAYS = 8;
const MAX_LOOKUPS = 100;

type Draft = Readonly<{
  date: string;
  kind: PremiereKind;
  seasonNumber: number;
  series: TvSeries;
}>;

/** The next episode, where it opens a season in the window; a special never does */
const seasonOpener = (
  facts: SeriesFacts | undefined,
  today: string,
  end: string,
): Pick<Draft, 'date' | 'seasonNumber'> | undefined => {
  const next = facts?.nextEpisodeToAir;
  if (!facts || !next?.airDate || next.seasonNumber === 0) {
    return undefined;
  }
  const date = next.airDate.slice(0, 10);
  return date >= today && date <= end && isSeasonPremiere(next, facts.seasons)
    ? { date, seasonNumber: next.seasonNumber }
    : undefined;
};

const compute = async (
  today: string,
): Promise<Readonly<{ failed: number; premieres: Premieres }>> => {
  const end = addDaysUtc(today, WINDOW_DAYS);

  const [discovered, onAir] = await Promise.all([
    discoverWindow({
      ...PAGES,
      end,
      only: STORIES_ONLY,
      start: today,
    }),
    // Best effort: without it the look-ups below go to shows in mid-season
    discoverWindow({
      ...PAGES,
      end: addDaysUtc(today, -1),
      only: STORIES_ONLY,
      start: addDaysUtc(today, -ON_AIR_DAYS),
    }).catch(() => ({ airing: [], failed: 1, newSeries: [] })),
  ]);
  let failed = discovered.failed + onAir.failed;

  const midSeason = new Set(
    [...onAir.airing, ...onAir.newSeries.map(({ series }) => series)].map(
      ({ id }) => id,
    ),
  );
  const returning = bestKnown(
    discovered.airing
      .filter(({ id }) => !midSeason.has(id))
      .map((series) => ({ kind: 'season-premiere', series }) as const),
    MAX_LOOKUPS,
  );
  // Stored a day per show, so most of these look-ups cost TMDB nothing
  const report = await getSeriesFactsReport(
    returning.map(({ series }) => series.id),
  );
  failed += report.failed.size;

  const chosen = choosePremieres<Draft>([
    ...discovered.newSeries,
    ...returning.flatMap((draft): ReadonlyArray<Draft> => {
      const facts = report.facts.get(draft.series.id);
      const opener = seasonOpener(facts, today, end);
      return opener ? [{ ...draft, ...opener }] : [];
    }),
  ]);

  // Discover names no service: that is in the details, the lead's with the
  // artwork it is drawn on. A failed read costs the ticket those facts, never
  // the ticket
  const enriched = await mapSettledPartial(chosen, ({ lead, series }) =>
    getShow(series.id, { artwork: lead }),
  );
  failed += enriched.failed;
  const detailed = new Map(
    enriched.values.map((series) => [series.id, series] as const),
  );
  const items = chosen.map((draft) => ({
    ...draft,
    daysAway: daysBetweenUtc(today, draft.date),
    series: detailed.get(draft.series.id) ?? draft.series,
  }));

  return { failed, premieres: { date: today, items } };
};

type Cached = Readonly<{ partial: boolean; premieres: Premieres }>;

/**
 * Cached for the day (Cache table, 24 h; 1 h when some lookups failed, so a
 * partial list is replaced soon). `partial` lets the route keep an incomplete
 * list out of the CDN for long.
 */
export const fetchPremieresWithStatus = (today = todayUtc()): Promise<Cached> =>
  // A day build: yesterday's list stands in while today's is built or when
  // it can't be (served as partial: short-cached)
  readDayBuild<Cached>({
    day: today,
    key: (day) => `premieres:v${HOME_BUILDS_VERSION}:${day}`,
    load: async () => {
      const { failed, premieres } = await compute(today);
      return { partial: failed > 0, premieres };
    },
  });
