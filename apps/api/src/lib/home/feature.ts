import type {
  Feature,
  FeatureOfTheDay,
  StillsPick,
  TvSeries,
} from '@tvseri.es/schemas';
import {
  buildStillImageUrl,
  episodeNumbersOf,
  factDeck,
  fallThroughOrder,
  featureKindOfDay,
  FEATURE_KINDS as KINDS,
  minutesPerEpisode,
  rotationIndex,
  runtimeOf,
  todayUtc,
} from '@tvseri.es/utils';
import { getShow } from '@/lib/catalogue';
import { hasTimeForAnother } from '@/lib/deadline';
import { getSeriesFactsReport } from '@/lib/seriesFacts';
import { fetchDiscoverTvSeries } from '@/lib/tmdb/discover';
import {
  fetchTvSeriesEpisodeStills,
  fetchTvSeriesSeason,
  fetchTvSeriesSeasonPoster,
} from '@/lib/tmdb/seasons';
import { mapSettledPartial } from '@/utils/limit';
import { logWarn } from '@/utils/logWarn';
import { archivePicks } from './archive';
import { backdropColorsOf, hasArtwork, withBackdropColor } from './artwork';
import { bingeShowOf, choicesFrom } from './binge';
import {
  buildFirstKind,
  type MomentOfDay,
  type Report,
  readMomentOfDay,
} from './momentOfDay';
import { fetchPremieresWithStatus } from './premieres';
import { pickSeasonStills, STILLS_EPISODES_LOOKED_AT } from './stills';

const ARCHIVE_YEARS = 15;
const MAX_STILLS_CANDIDATES = 8;
/**
 * The archive's next shows after the day's: Home draws the first one no row
 * above it already draws (the same pool read, no extra request)
 */
const MOMENT_ALTERNATES = 3;
/**
 * Season in stills tries one more show after the day's, when time allows
 * (a season's stills: up to 24 TMDB calls, once a day); its failures never
 * mark the day's build partial
 */
const STILLS_ALTERNATES = 1;

const ignore: Report = () => undefined;

export type FeatureKind = (typeof KINDS)[number];
type Kind = FeatureKind;

/** Well-known, well-rated shows: the pool for the binge, stills and facts */
const fetchTopPool = async () =>
  (
    await fetchDiscoverTvSeries({
      sort_by: 'vote_average.desc',
      'vote_count.gte': 5000,
    })
  ).items.filter(hasArtwork);

const ARCHIVE_VOTES = 2000;

/**
 * Old and top rated, and not in what's popular right now; plus the all-time
 * top rated list (same vote floor) for "Top 5 all time"
 */
const fetchArchivePool = async (date: string) => {
  const cutoff = new Date(`${date}T00:00:00Z`);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - ARCHIVE_YEARS);
  const [old, popular, allTime] = await Promise.all([
    fetchDiscoverTvSeries({
      'first_air_date.lte': todayUtc(cutoff.getTime()),
      sort_by: 'vote_average.desc',
      'vote_count.gte': ARCHIVE_VOTES,
    }),
    fetchDiscoverTvSeries({ sort_by: 'popularity.desc' }),
    fetchDiscoverTvSeries({
      sort_by: 'vote_average.desc',
      'vote_count.gte': ARCHIVE_VOTES,
    }),
  ]);
  const trending = new Set(popular.items.map((series) => series.id));
  return {
    pool: old.items.filter(
      (series) => hasArtwork(series) && !trending.has(series.id),
    ),
    topRated: allTime.items,
  };
};

/** The day's pick and the next shows in the pool, to compare (≤ 4) */
const binge = async (
  date: string,
  report: Report,
): Promise<Feature | undefined> => {
  const pool = await fetchTopPool();
  const picks = choicesFrom(pool, rotationIndex(date, pool.length, 'binge'));
  const [pick] = picks;
  // Minutes an episode from the facts' total (every episode's own runtime
  // summed), so the total agrees with the Library's and Duration's; the last
  // aired one alone is often a long finale. Without facts, it stands in
  const [series, { facts, failed }] = await Promise.all([
    pick && getShow(pick.id),
    getSeriesFactsReport(picks.map((choice) => choice.id)),
  ]);
  report(failed.size);
  const runtimeFor = (show: TvSeries) =>
    minutesPerEpisode(facts.get(show.id)) || runtimeOf(show);
  if (!pick || !series || series.numberOfEpisodes === 0) {
    return undefined;
  }
  const episodeRuntime = runtimeFor(series);
  const merged = { ...pick, ...series, backdropImage: pick.backdropImage };
  const others = await mapSettledPartial(picks.slice(1), async (other) => {
    const details = await getShow(other.id);
    return details
      ? bingeShowOf(
          { ...other, ...details, backdropImage: other.backdropImage },
          runtimeFor(details),
        )
      : undefined;
  });
  report(others.failed);
  const first = bingeShowOf(merged, episodeRuntime);
  return {
    episodeRuntime,
    kind: 'binge',
    numberOfEpisodes: series.numberOfEpisodes,
    series: merged,
    shows: first ? [first, ...others.values] : others.values,
    totalMinutes: Math.round(series.numberOfEpisodes * episodeRuntime),
  };
};

const archive = async (date: string): Promise<Feature | undefined> => {
  const { pool, topRated } = await fetchArchivePool(date);
  const [pick, ...alternates] = archivePicks(
    pool,
    topRated,
    rotationIndex(date, pool.length, 'archive'),
    date,
    1 + MOMENT_ALTERNATES,
  );
  return pick ? { ...pick, alternates, kind: 'archive' } : undefined;
};

const didYouKnow = async (
  date: string,
  report: Report,
): Promise<Feature | undefined> => {
  const pool = await fetchTopPool();
  const picks = choicesFrom(pool, rotationIndex(date, pool.length, 'facts'));
  // The backdrops' colours (the cards' shades) and the facts' totals (as
  // Binge's: the last episode alone is often a long finale) beside the
  // details
  const [colors, details, { facts, failed }] = await Promise.all([
    backdropColorsOf(picks),
    mapSettledPartial(picks, async (pick) => {
      const series = await getShow(pick.id);
      return series ? { pick, series } : undefined;
    }),
    getSeriesFactsReport(picks.map((pick) => pick.id)),
  ]);
  report(details.failed + failed.size);
  const detailed = details.values.map(({ pick, series }) =>
    withBackdropColor(
      { ...series, backdropImage: pick.backdropImage },
      pick.backdropPath,
      colors,
    ),
  );
  if (detailed.length === 0) {
    return undefined;
  }
  return {
    facts: factDeck(detailed, (id) => minutesPerEpisode(facts.get(id))),
    kind: 'did-you-know',
  };
};

const stillsFor = async (
  candidate: TvSeries,
  report: Report,
): Promise<StillsPick | undefined> => {
  const series = await getShow(candidate.id);
  // The newest season that has fully aired and has enough episodes
  const target = [...(series?.seasons ?? [])]
    .reverse()
    .find(
      (season) =>
        (season.numberOfEpisodes ?? 0) >= 6 &&
        season.numberOfAiredEpisodes === season.numberOfEpisodes,
    );
  if (!series || !target) {
    return undefined;
  }

  const [details, posterImage, episodes] = await Promise.all([
    fetchTvSeriesSeason(series.id, target.seasonNumber),
    fetchTvSeriesSeasonPoster(series.id, target.seasonNumber),
    mapSettledPartial(
      // The season's real numbers: TMDB numbers some shows on across seasons
      episodeNumbersOf(
        target,
        Math.min(target.numberOfEpisodes ?? 0, STILLS_EPISODES_LOOKED_AT),
      ),
      async (episodeNumber) => ({
        episodeNumber,
        stills: await fetchTvSeriesEpisodeStills(
          series.id,
          target.seasonNumber,
          episodeNumber,
        ),
      }),
    ),
  ]);

  report(episodes.failed);
  const picked = pickSeasonStills(episodes.values);
  if (!picked || !details) {
    // Says in the log why a day has no stills: which seasons fell short
    logWarn(
      `Stills: ${series.title} season ${target.seasonNumber} has too few stills that pass the rule`,
      '',
    );
    return undefined;
  }

  return {
    season: {
      airDate: details.airDate,
      numberOfEpisodes: details.numberOfEpisodes ?? 0,
      posterImage: posterImage ?? series.posterImage,
      seasonNumber: target.seasonNumber,
    },
    series: { ...series, backdropImage: candidate.backdropImage },
    stills: picked.map(({ episodeNumber, still }) => ({
      episodeNumber,
      image: buildStillImageUrl(still.path, 'w300'),
      title:
        details.episodes.find(
          (episode) => episode.episodeNumber === episodeNumber,
        )?.title ?? '',
    })),
  };
};

/**
 * Tries a few shows from the pool: the first whose season passes the rule,
 * and the next one as its alternate (for when a row above on Home already
 * draws the first)
 */
const stills = async (
  date: string,
  report: Report,
): Promise<Feature | undefined> => {
  const pool = await fetchTopPool();
  const start = rotationIndex(date, pool.length, 'stills');
  const found: StillsPick[] = [];
  let sparesTried = 0;
  for (let i = 0; i < Math.min(MAX_STILLS_CANDIDATES, pool.length); i++) {
    const spare = found.length > 0;
    if (spare && sparesTried >= STILLS_ALTERNATES) {
      break;
    }
    // Out of time: no next show (partial, kept an hour, only when there is
    // none yet: a spare is never worth a rebuild)
    if (i > 0 && !hasTimeForAnother()) {
      if (!spare) {
        report(1);
      }
      break;
    }
    if (spare) {
      sparesTried += 1;
    }
    const candidate = pool[(start + i) % pool.length];
    try {
      const pick =
        candidate && (await stillsFor(candidate, spare ? ignore : report));
      if (pick) {
        found.push(pick);
      }
    } catch (error) {
      logWarn('Stills candidate failed, trying the next show', error);
      if (!spare) {
        report(1);
      }
    }
  }
  const [pick, ...alternates] = found;
  return pick ? { ...pick, alternates, kind: 'stills' } : undefined;
};

const BUILDERS: Readonly<
  Record<Kind, (date: string, report: Report) => Promise<Feature | undefined>>
> = {
  archive,
  binge,
  'did-you-know': didYouKnow,
  stills,
};

const build = async (
  date: string,
  report: Report,
  only?: Kind,
): Promise<Feature | undefined> => {
  if (!only) {
    const { partial, premieres } = await fetchPremieresWithStatus(date);
    if (partial) {
      report(1);
    }
    if (premieres.countdown.isDue) {
      // the Countdown's shade: each premiere's backdrop colour
      const { items } = premieres.countdown;
      const colors = await backdropColorsOf(items.map((item) => item.series));
      return {
        kind: 'countdown',
        premieres: items.map((item) => ({
          ...item,
          series: withBackdropColor(
            item.series,
            item.series.backdropPath,
            colors,
          ),
        })),
      };
    }
  }

  // The day's pick first, then the next moments in the pool (when it has
  // nothing today: no season passes the stills rule...). `only`: that kind
  // alone (the dev preview)
  const planned = only ?? featureKindOfDay(date);
  return buildFirstKind({
    builders: BUILDERS,
    date,
    order: fallThroughOrder(KINDS, planned).slice(0, only ? 1 : undefined),
    planned,
    report,
    slot: 'feature',
  });
};

/**
 * The feature of the day, a day build (`readMomentOfDay`). `partial` tells
 * the route to keep it out of the CDN; `result` is undefined when there is
 * nothing to show.
 */
export const fetchFeatureOfTheDay = (
  date: string,
  only?: FeatureKind,
): Promise<MomentOfDay<FeatureOfTheDay>> =>
  readMomentOfDay({
    build: async (report) => {
      const feature = await build(date, report, only);
      return feature ? { date, feature } : undefined;
    },
    date,
    only,
    slot: 'feature',
  });
