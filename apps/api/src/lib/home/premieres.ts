import { HOME_BUILDS_VERSION } from '@tvseri.es/constants';
import type {
  Premiere,
  PremiereKind,
  Premieres,
  TvSeries,
} from '@tvseri.es/schemas';
import {
  addDaysUtc,
  daysBetweenUtc,
  episodeKindOf,
  todayUtc,
} from '@tvseri.es/utils';
import { getShow } from '@/lib/catalogue';
import { readDayBuild } from '@/lib/db/cache/readThroughDay';
import { fetchTvSeriesSeason } from '@/lib/tmdb/seasons';
import { mapSettledPartial } from '@/utils/limit';
import { withTitleTreatment } from './artwork';
import { discoverWindow } from './discoverWindow';

const WINDOW_DAYS = 60;
const MAX_DETAILS = 30;
const MAX_ITEMS = 20;

/** Every episode on one day is a binge drop; spread over days is weekly */
const releasePattern = async (
  seriesId: number,
  seasonNumber: number,
): Promise<Premiere['release']> => {
  const season = await fetchTvSeriesSeason(seriesId, seasonNumber);
  const dates = new Set(
    (season?.episodes ?? [])
      .map((episode) => episode.airDate.slice(0, 10))
      .filter(Boolean),
  );
  if ((season?.episodes.length ?? 0) < 2 || dates.size === 0) {
    return null;
  }
  return dates.size === 1 ? 'full-season' : 'weekly';
};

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
  const drafts = [...discovered.newSeries, ...details.values]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, MAX_ITEMS);

  // The logo and the release pattern for what's left; both are optional
  const enriched = await mapSettledPartial(drafts, async (draft) => {
    const [series, release] = await Promise.all([
      withTitleTreatment(draft.series),
      releasePattern(draft.series.id, draft.seasonNumber).catch(() => null),
    ]);
    return {
      date: draft.date,
      daysAway: daysBetweenUtc(today, draft.date),
      kind: draft.kind,
      release,
      seasonNumber: draft.seasonNumber,
      series,
    } satisfies Premiere;
  });
  failed += enriched.failed;
  // A premiere is drawn on its backdrop, so one without it is left out
  const items = enriched.values.filter(({ series }) => !!series.backdropImage);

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
