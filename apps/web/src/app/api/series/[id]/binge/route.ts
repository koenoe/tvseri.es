import { failedJson, notFoundJson, publicJson } from '@/app/api/cacheHeaders';
import { isTmdbId } from '@/app/api/handlers';
import { isUnavailable } from '@/lib/cache/unavailable';
import { loadAiringBinge } from '@/lib/series/loaders';

/**
 * The airing season a member can wait out and its binge day, for a tile's
 * Remote (B) and the lanes that fold a waiting show out: a show fact, the
 * show page's own cached read. Public, CDN-cached like the API's `short`
 * profile; null when there is no season to wait out, and in an outage (kept
 * briefly then).
 */
export async function GET(
  _req: Request,
  { params }: Readonly<{ params: Promise<{ id: string }> }>,
) {
  const { id } = await params;
  if (!isTmdbId(id)) {
    return notFoundJson();
  }
  try {
    const binge = await loadAiringBinge(Number(id));
    return isUnavailable(binge)
      ? publicJson(null, { life: 'unavailable' })
      : publicJson(binge, { life: 'short' });
  } catch {
    return failedJson();
  }
}
