import type { StillsOfTheDay, StillsPick, TvSeries } from '@tvseri.es/schemas';
import {
  buildStillImageUrl,
  episodeNumbersOf,
  rotatedForDay,
} from '@tvseri.es/utils';
import { getShow } from '@/lib/catalogue';
import { hasTimeForAnother } from '@/lib/deadline';
import { fetchDiscoverTvSeries } from '@/lib/tmdb/discover';
import {
  fetchTvSeriesEpisodeStills,
  fetchTvSeriesSeason,
  fetchTvSeriesSeasonPoster,
} from '@/lib/tmdb/seasons';
import { mapSettledPartial } from '@/utils/limit';
import { logWarn } from '@/utils/logWarn';
import { hasArtwork } from './artwork';
import { type HomeBuild, type Report, readHomeBuild } from './homeBuild';
import { pickSeasonStills, STILLS_EPISODES_LOOKED_AT } from './stills';

const MAX_CANDIDATES = 8;
/**
 * One more series is tried after the day's, when time allows (a season's
 * stills: up to 24 TMDB calls, once a day); its failures never mark the day's
 * build partial
 */
const MAX_SPARES_TRIED = 1;

const ignore: Report = () => undefined;

/** Well-known, well-rated series */
const fetchPool = async () =>
  (
    await fetchDiscoverTvSeries({
      sort_by: 'vote_average.desc',
      'vote_count.gte': 5000,
    })
  ).items.filter(hasArtwork);

const stillsFor = async (
  candidate: TvSeries,
  report: Report,
): Promise<StillsPick | undefined> => {
  const series = await getShow(candidate.id);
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

/** The first series from the pool whose season passes the rule, then a spare */
const pickStills = async (
  date: string,
  report: Report,
): Promise<ReadonlyArray<StillsPick>> => {
  const candidates = rotatedForDay(await fetchPool(), date, 'stills').slice(
    0,
    MAX_CANDIDATES,
  );
  const picks: StillsPick[] = [];
  let sparesTried = 0;
  for (const [index, candidate] of candidates.entries()) {
    const spare = picks.length > 0;
    if (spare && sparesTried >= MAX_SPARES_TRIED) {
      break;
    }
    // Out of time: no next series (partial, kept an hour, only when there is
    // none yet: a spare is never worth a rebuild)
    if (index > 0 && !hasTimeForAnother()) {
      if (!spare) {
        report(1);
      }
      break;
    }
    if (spare) {
      sparesTried += 1;
    }
    try {
      const pick = await stillsFor(candidate, spare ? ignore : report);
      if (pick) {
        picks.push(pick);
      }
    } catch (error) {
      logWarn('Stills candidate failed, trying the next series', error);
      if (!spare) {
        report(1);
      }
    }
  }
  return picks;
};

/**
 * One season in stills, a day build (`readHomeBuild`). `partial` tells the
 * route to keep it out of the CDN; `result` is undefined when no season passes.
 */
export const fetchStillsOfTheDay = (
  date: string,
): Promise<HomeBuild<StillsOfTheDay>> =>
  readHomeBuild({
    build: async (report) => {
      const picks = await pickStills(date, report);
      return picks.length > 0 ? { date, picks } : undefined;
    },
    date,
    slot: 'stills',
  });
