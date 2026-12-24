import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import type { PremiereKind, Premieres, TvSeries } from '@tvseri.es/schemas';
import {
  addDaysUtc,
  daysBetweenUtc,
  episodeKindOf,
  todayUtc,
} from '@tvseri.es/utils';
import { getShow } from '@/lib/catalogue';
import { readDayBuild } from '@/lib/db/cache/readThroughDay';
import { STORIES_ONLY } from '@/lib/duration/buckets';
import { mapSettledPartial } from '@/utils/limit';
import { discoverWindow } from './discoverWindow';
import { choosePremieres } from './premiereChoice';

const WINDOW_DAYS = 60;
const MAX_DETAILS = 30;

type Draft = Readonly<{
  date: string;
  kind: PremiereKind;
  seasonNumber: number;
  series: TvSeries;
}>;

const compute = async (
  today: string,
): Promise<Readonly<{ failed: number; premieres: Premieres }>> => {
  const end = addDaysUtc(today, WINDOW_DAYS);

  // Two pages hold more returning shows than are looked up (MAX_DETAILS)
  const discovered = await discoverWindow({
    airingPages: 2,
    end,
    only: STORIES_ONLY,
    start: today,
  });
  let failed = discovered.failed;

  // Returning shows: only a next episode that opens a season. A finale or a
  // special isn't a premiere, and an airing show's next episode is days
  // away, so finales would fill the rail before any premiere weeks off
  const returning = discovered.airing.slice(0, MAX_DETAILS);
  const details = await mapSettledPartial(returning, async (item) => {
    const series = await getShow(item.id);
    const next = series?.nextEpisodeToAir;
    if (!series || !next?.airDate || next.seasonNumber === 0) {
      return undefined;
    }
    const date = next.airDate.slice(0, 10);
    if (date < today || date > end) {
      return undefined;
    }
    const kind = episodeKindOf(
      next,
      (series.seasons ?? []).map((season) => ({
        episodeCount: season.numberOfEpisodes ?? 0,
        firstEpisodeNumber: season.firstEpisodeNumber,
        seasonNumber: season.seasonNumber,
      })),
    );
    return kind === 'season-premiere'
      ? ({
          date,
          kind,
          seasonNumber: next.seasonNumber,
          series,
        } satisfies Draft)
      : undefined;
  });

  failed += details.failed;
  const chosen = choosePremieres<Draft>([
    ...discovered.newSeries,
    ...details.values,
  ]);

  // Discover names no service, so a new series' details are read too, and the
  // lead's with the artwork it is drawn on. A failed read costs the ticket
  // those facts, never the ticket
  const enriched = await mapSettledPartial(
    chosen.filter(({ kind, lead }) => lead || kind === 'new-series'),
    ({ lead, series }) => getShow(series.id, { artwork: lead }),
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
