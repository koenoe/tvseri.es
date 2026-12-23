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
import { detectDominantColorsFromImages } from '@/lib/detectDominantColorFromImage';
import { fetchTvSeriesSeason } from '@/lib/tmdb/seasons';
import { mapSettledPartial } from '@/utils/limit';
import { logWarn } from '@/utils/logWarn';
import { withTitleTreatment } from './artwork';
import { discoverWindow } from './discoverWindow';

const WINDOW_DAYS = 60;
const MAX_DETAILS = 30;
const MAX_ITEMS = 20;
const COUNTDOWN_DAYS = 3;

/**
 * "Big": a new series or a season premiere of a show with this much pull.
 * TMDB popularity is a rolling score (the top shows sit in the hundreds),
 * vote count is lifetime attention, which suits returning shows.
 */
const BIG_PREMIERE = Object.freeze({ popularity: 150, voteCount: 3000 });

const isBig = (series: TvSeries) =>
  series.popularity >= BIG_PREMIERE.popularity ||
  series.voteCount >= BIG_PREMIERE.voteCount;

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

/**
 * Premieres are drawn on their backdrop (the row's tickets, the Countdown's
 * card), so one without it is left out. `skippedCountdown` names a big
 * premiere close enough for the Countdown that was left out for it: One
 * season in stills then keeps its place.
 */
export const withArtwork = (
  items: ReadonlyArray<Premiere>,
): Readonly<{ items: Premiere[]; skippedCountdown: string | null }> => {
  const skipped = items.find(
    (item) =>
      !item.series.backdropImage &&
      item.isBig &&
      item.daysAway <= COUNTDOWN_DAYS,
  );
  return {
    items: items.filter((item) => !!item.series.backdropImage),
    skippedCountdown: skipped?.series.title ?? null,
  };
};

/**
 * The next three big premieres, each with its backdrop's colour, the card's
 * shade. Detected once per image and stored for good; one that can't be read
 * keeps '#000000', unknown, and the card its near-black shade.
 */
const countdownOf = async (
  items: ReadonlyArray<Premiere>,
): Promise<Premieres['countdown']> => {
  const big = items.filter((item) => item.isBig).slice(0, 3);
  const colors = await detectDominantColorsFromImages({
    paths: big.flatMap(({ series }) => series.backdropPath ?? []),
    size: 'w780',
  }).catch((error: unknown) => {
    logWarn('Backdrop colours failed, the Countdown keeps its shade', error);
    return new Map<string, string>();
  });
  return {
    isDue: (big[0]?.daysAway ?? Number.POSITIVE_INFINITY) <= COUNTDOWN_DAYS,
    items: big.map((item) => {
      const color = colors.get(item.series.backdropPath ?? '');
      return color
        ? { ...item, series: { ...item.series, backdropColor: color } }
        : item;
    }),
  };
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

  // Two pages of returning shows are enough to find the big premieres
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
      isBig: isBig(series),
      kind: draft.kind,
      release,
      seasonNumber: draft.seasonNumber,
      series,
    } satisfies Premiere;
  });
  failed += enriched.failed;
  const { items, skippedCountdown } = withArtwork(enriched.values);
  items.sort((a, b) => a.date.localeCompare(b.date));
  if (skippedCountdown) {
    logWarn(
      `Countdown: ${skippedCountdown} has no artwork, One season in stills keeps its place`,
      '',
    );
  }

  return {
    failed,
    premieres: { countdown: await countdownOf(items), date: today, items },
  };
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
    key: (day) => `premieres:v6:${day}`,
    load: async () => {
      const { failed, premieres } = await compute(today);
      return { partial: failed > 0, premieres };
    },
  });
