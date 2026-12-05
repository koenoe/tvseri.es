import {
  failedJson,
  notFoundJson,
  publicJson,
  unavailableJson,
} from '@/app/api/cacheHeaders';
import { isTmdbId } from '@/app/api/handlers';
import { isUnavailable } from '@/lib/cache/unavailable';
import { loadRuntimes } from '@/lib/series/loaders';

/** One request for the whole show instead of one per season. */
export async function GET(
  _req: Request,
  { params }: Readonly<{ params: Promise<{ id: string }> }>,
) {
  const { id } = await params;
  if (!isTmdbId(id)) {
    return notFoundJson();
  }
  try {
    const runtimes = await loadRuntimes(Number(id));
    if (isUnavailable(runtimes)) {
      return unavailableJson();
    }
    return publicJson(runtimes, { life: 'short' });
  } catch {
    return failedJson();
  }
}
