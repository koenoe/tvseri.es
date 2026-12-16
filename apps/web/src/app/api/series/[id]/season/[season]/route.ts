import { failedJson, notFoundJson, publicJson } from '@/app/api/cacheHeaders';
import { isSeasonOrEpisode, isTmdbId } from '@/app/api/handlers';
import { loadSeasonForWrite } from '@/lib/series/forWrite';
import { toShowSeasonEpisodes } from '@/lib/series/seasonEpisodes';

export async function GET(
  _req: Request,
  { params }: Readonly<{ params: Promise<{ id: string; season: string }> }>,
) {
  const { id, season } = await params;
  if (!isTmdbId(id) || !isSeasonOrEpisode(season)) {
    return notFoundJson();
  }
  try {
    const result = await loadSeasonForWrite(Number(id), Number(season));
    if (!result) {
      return notFoundJson('short');
    }
    return publicJson(toShowSeasonEpisodes(result), { life: 'short' });
  } catch {
    return failedJson();
  }
}
