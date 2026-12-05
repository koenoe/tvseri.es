import type { TvSeries } from '@tvseri.es/schemas';

import { isUnavailable } from '@/lib/cache/unavailable';
import SeedSeries from '@/lib/marking/SeedSeries';

import { loadRuntimes } from '@/lib/series/loaders';
import { NO_RUNTIMES, nextAirOf } from '@/lib/series/progress/progressLine';
import { getViewerSeed } from '../../_data/viewerSeed';
import ProgressBar from './ProgressBar';

/**
 * Seeds the marking store with the viewer's marks (signed out: the seasons
 * only), then the line, for everyone in the same place. A Suspense hole (reads
 * the session).
 */
export default async function ProgressHole({
  series,
}: Readonly<{
  series: Pick<
    TvSeries,
    'id' | 'nextEpisodeToAir' | 'seasons' | 'specials' | 'status'
  >;
}>) {
  const [{ seed, signedIn }, runtimes] = await Promise.all([
    getViewerSeed(series),
    loadRuntimes(series.id),
  ]);
  const knownRuntimes = isUnavailable(runtimes) ? NO_RUNTIMES : runtimes;
  const next = nextAirOf(series);
  return (
    <>
      <SeedSeries seed={seed} />
      <ProgressBar
        next={next}
        runtimes={knownRuntimes}
        seriesId={series.id}
        signedIn={signedIn}
      />
    </>
  );
}
