import type { AiringBinge, SeriesDetails } from '@tvseri.es/schemas';
import { Suspense } from 'react';
import Page from '@/components/background/Page';
import { toShowSummary } from '@/lib/series/showSummary';
import ShowProvider from '../_lib/ShowProvider';
import AdminHole from './admin/AdminHole';
import Cast, { CastSkeleton } from './cast/Cast';
import CreatedBy from './cast/CreatedBy';
import EpisodeModalIsland from './episode-modal/EpisodeModalIsland';
import EpisodesSection from './episodes/EpisodesSection';
import type { ShowQuery } from './episodes/ViewerWall';
import { CAST_FRAME, FIRST_SCREEN, RECOMMENDATIONS_FRAME } from './frames';
import Hero from './hero/Hero';
import HistorySheetIsland from './history/HistorySheetIsland';
import Storyline from './info/Storyline';
import DialogHosts from './picker/DialogHosts';
import Recommendations from './recommendations/Recommendations';

/**
 * The page colour and backdrop come from `Page` (first frame on a hard load,
 * restored on Back). The shell never seeds the marking store: the viewer's seed
 * (seasons, marks, status) arrives in the holes that read it, so a signed-out
 * shell seed can never replace it.
 */
export default function ShowContent({
  binge,
  query,
  series,
}: Readonly<{
  /** The airing season a member can wait out (`loadAiringBingeOrNull`), cached */
  binge: AiringBinge | null;
  /** The request's query: read only in the episodes' viewer hole */
  query: ShowQuery;
  series: SeriesDetails;
}>) {
  const show = toShowSummary(series, binge);
  return (
    <ShowProvider show={show}>
      <Page
        animateBackground
        backgroundClassName="max-md:hidden"
        backgroundColor={series.backdropColor}
        backgroundImage={series.backdropImage}
        backgroundPriority
      >
        <div data-slot="show" data-testid="route-show">
          <div className={FIRST_SCREEN}>
            <Hero series={series} />
            <div className={CAST_FRAME} data-slot="cast-block">
              <CreatedBy creators={series.createdBy} />
              <Suspense fallback={<CastSkeleton />}>
                <Cast creators={series.createdBy} seriesId={series.id} />
              </Suspense>
            </div>
          </div>
          <EpisodesSection query={query} series={series} />
          <div className={RECOMMENDATIONS_FRAME} data-slot="recommendations">
            <Recommendations seriesId={series.id} />
          </div>
          <Storyline series={series} />
        </div>
        {/* Admins only; inside Page: the tray drives the page colour. */}
        <Suspense fallback={null}>
          <AdminHole series={series} />
        </Suspense>
      </Page>
      <Suspense fallback={null}>
        <HistorySheetIsland />
        <EpisodeModalIsland />
      </Suspense>
      <DialogHosts />
    </ShowProvider>
  );
}
