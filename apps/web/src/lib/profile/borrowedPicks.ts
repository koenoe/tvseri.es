import type { Circle, Season, TvSeries } from '@tvseri.es/schemas';
import { formatDuration } from '@tvseri.es/utils';

import type { UpNextFact } from '@/components/up-next/upNextCopy';

import { circleLine, seasonsLabel } from './heroCopy';

/** What an empty Up next borrows: its pick and the two × Not now swaps to */
const PICKS = 3;

/** A series an empty Up next borrows, before its page is read */
export type PickCandidate = Readonly<{
  circle: boolean;
  id: number;
  /** Where it comes from: "Finished by 2 people you follow", "Popular this week" */
  line: string;
  /** Popular this week: the list's own copy of the series, used when `/series/:id` has none */
  listed?: TvSeries;
}>;

/** What the viewer's circle offers first; Popular this week fills in when it's empty */
export const circleCandidates = (
  circle: Circle | null,
): ReadonlyArray<PickCandidate> =>
  (circle?.picks ?? []).slice(0, PICKS).map((pick) => ({
    circle: true,
    id: pick.show.id,
    line: circleLine(pick.kind, pick.people.length),
  }));

export const popularCandidates = (
  shows: ReadonlyArray<TvSeries>,
): ReadonlyArray<PickCandidate> =>
  shows.slice(0, PICKS).map((show) => ({
    circle: false,
    id: show.id,
    line: 'Popular this week',
    listed: show,
  }));

/** The pick's words: always the first episode, as nobody has started it */
export function pickWords(
  candidate: PickCandidate,
  series: TvSeries,
  season: Pick<Season, 'episodes'> | null,
): Readonly<{
  code: string;
  episodeTitle: string;
  facts: ReadonlyArray<UpNextFact>;
}> {
  const first = season?.episodes[0];
  const runtime: ReadonlyArray<UpNextFact> = first?.runtime
    ? [{ kind: 'runtime', text: formatDuration(first.runtime) }]
    : [];
  return {
    code: 'S01E01',
    episodeTitle: first?.title ?? series.title,
    facts: [
      ...runtime,
      { kind: 'seasons', text: seasonsLabel(series) },
      {
        highlight: true,
        kind: candidate.circle ? 'people' : 'trending',
        text: candidate.line,
      },
    ],
  };
}
