import MarkingProvider from '@/lib/marking/MarkingProvider';
import type { SeriesBase } from '@/lib/marking/types';
import { season } from '@/lib/series/episodes/testData';
import type { ShowSummary } from '@/lib/series/showSummary';
import ShowProvider from '../../_lib/ShowProvider';
import EpisodesView from './EpisodesView';

/** Test harness: a twelve-episode, one-season show's wall for a viewer. */
const SEASON = season(1, 12);

/** Season 1's size, for the marking view (`view({ seasons })`). */
export const SEASON_ONE = [
  { airedEpisodeCount: 12, episodeCount: 12, seasonNumber: 1 },
] as const;

const SHOW: ShowSummary = {
  backdrop: '',
  id: 1,
  logo: '',
  nextEpisodeToAir: null,
  seasons: [
    {
      airDate: '2024-06-01',
      airedEpisodeCount: 12,
      episodeCount: 12,
      seasonNumber: 1,
      title: 'Season 1',
    },
  ],
  slug: 'show',
  status: 'Ended',
  title: 'Show',
};

export function Wall({
  completed = null,
  marks,
}: Readonly<{ completed?: number | null; marks: SeriesBase }>) {
  return (
    <MarkingProvider>
      <ShowProvider show={SHOW}>
        <EpisodesView
          completed={completed}
          personal
          season={{ episodes: SEASON, seasonNumber: 1 }}
          seasonNumber={1}
          seriesId={1}
          view={marks}
        />
      </ShowProvider>
    </MarkingProvider>
  );
}
