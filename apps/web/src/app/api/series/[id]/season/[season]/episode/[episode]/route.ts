import { failedJson, notFoundJson, publicJson } from '@/app/api/cacheHeaders';
import { isTmdbId } from '@/app/api/handlers';
import { isUnavailable } from '@/lib/cache/unavailable';
import { toEpisodeModalCredits } from '@/lib/series/episodeCredits';
import { episodeCreditsOf } from '@/lib/series/episodeSlugs';
import {
  loadEpisodeWithCredits,
  loadSeriesCredits,
} from '@/lib/series/loaders';

// Four digits: TMDB numbers some shows' seasons by year
const SEASON = /^\d{1,4}$/;
const EPISODE = /^\d{1,4}$/;

type Params = Readonly<{ id: string; season: string; episode: string }>;

/**
 * The regulars are best effort: without them the modal still has the episode's
 * own credits.
 */
export async function GET(
  _req: Request,
  { params }: Readonly<{ params: Promise<Params> }>,
) {
  const { episode, id, season } = await params;
  if (!isTmdbId(id) || !SEASON.test(season) || !EPISODE.test(episode)) {
    return notFoundJson();
  }
  const seriesId = Number(id);
  try {
    const [details, regulars] = await Promise.all([
      loadEpisodeWithCredits(seriesId, Number(season), Number(episode)),
      loadSeriesCredits(seriesId).catch(() => null),
    ]);
    const credits = isUnavailable(regulars) ? null : regulars;
    if (!details) {
      return notFoundJson('short');
    }
    return publicJson(
      toEpisodeModalCredits(episodeCreditsOf(details), credits?.cast ?? []),
      {
        life: credits ? 'short' : 'no-store',
      },
    );
  } catch {
    return failedJson();
  }
}
