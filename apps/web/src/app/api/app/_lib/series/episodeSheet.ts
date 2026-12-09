import 'server-only';

import type {
  AppEpisode,
  EpisodeRef,
  EpisodeWithCredits,
  Person,
} from '@tvseri.es/schemas';
import { episodeCode } from '@tvseri.es/schemas';
import { nextEpisode } from '@/lib/marking/progress';
import { NOT_WATCHED } from '@/lib/marking/recordStubText';
import type { SeriesBase } from '@/lib/marking/types';
import {
  toEpisodeModalCredits,
  toRollBlocks,
} from '@/lib/series/episodeCredits';
import {
  ratingLabel,
  type SeasonRatingsView,
} from '@/lib/series/episodeRatings';
import { episodeCreditsOf } from '@/lib/series/episodeSlugs';
import { positionLabel, stepEpisode } from '@/lib/series/episodes/episodeSteps';
import { formatAirDate } from '@/lib/series/episodes/format';
import { markEpisodes } from '@/lib/series/episodes/marks';
import { seasonName } from '@/lib/series/episodes/panelRows';
import type { ShowEpisode } from '@/lib/series/seasonEpisodes';
import type { ShowSeason } from '@/lib/series/showSummary';

import { airDateOf, appRecordOf, runtimeWords } from './tiles';

/** The roll's blocks (`toRollBlocks`), each person as text: a name, a character */
function creditsOf(
  details: Pick<EpisodeWithCredits, 'credits'>,
  regulars: ReadonlyArray<Person>,
): AppEpisode['credits'] {
  const blocks = toRollBlocks(
    toEpisodeModalCredits(episodeCreditsOf(details), regulars),
  );
  return blocks.map((block) => ({
    people:
      block.kind === 'pairs'
        ? block.people.map(({ character, id, image, name }) => ({
            id,
            image,
            name,
            role: character,
          }))
        : block.people.map(({ id, name }) => ({
            id,
            image: '',
            name,
            role: '',
          })),
    role: block.role,
  }));
}

/** IMDb's rating as the modal's facts end: "8.4 IMDb", or "No rating" */
function ratingOf(
  ratings: SeasonRatingsView | null,
  episodeNumber: number,
): AppEpisode['rating'] {
  const rating = ratingLabel(ratings, episodeNumber);
  return rating === null
    ? { rated: false, text: 'No rating' }
    : { rated: true, text: `${rating} IMDb` };
}

const refOf = (ref: EpisodeRef | null) =>
  ref && { episodeNumber: ref.episodeNumber, seasonNumber: ref.seasonNumber };

type Input = Readonly<{
  details: Pick<EpisodeWithCredits, 'credits'>;
  /** The episode in its season's cached read; undefined when that lacks it */
  episode: ShowEpisode | undefined;
  ratings: SeasonRatingsView | null;
  ref: EpisodeRef;
  regulars: ReadonlyArray<Person>;
  seasons: ReadonlyArray<ShowSeason>;
  /** Signed out there is no record and no Next up: nothing about a viewer */
  signedIn: boolean;
  view: SeriesBase;
}>;

/**
 * The episode sheet, as the web's modal draws it (`EpisodeView`): the
 * season's own episode for its words and still, the viewer's record
 * (`recordWords`, else "Not watched yet"), the ‹ › steps and the roll
 */
export function toAppEpisode({
  details,
  episode,
  ratings,
  ref,
  regulars,
  seasons,
  signedIn,
  view,
}: Input): AppEpisode {
  const [marked] = episode
    ? markEpisodes(view, ref.seasonNumber, [episode], nextEpisode(view))
    : [];
  const mark = marked?.mark ?? 'unaired';
  return {
    airDate: airDateOf(episode?.airDate),
    airDateText: formatAirDate(episode?.airDate ?? ''),
    code: episodeCode(ref),
    credits: creditsOf(details, regulars),
    description: episode?.description ?? '',
    episodeNumber: ref.episodeNumber,
    mark,
    next: refOf(stepEpisode(seasons, ref, 1)),
    position: positionLabel(seasons, ref),
    previous: refOf(stepEpisode(seasons, ref, -1)),
    rating: ratingOf(ratings, ref.episodeNumber),
    record: signedIn
      ? (appRecordOf(mark, marked?.record) ?? {
          at: null,
          restore: null,
          source: null,
          text: NOT_WATCHED,
        })
      : null,
    runtime: runtimeWords(episode?.runtime ?? 0),
    season: seasonName(ref.seasonNumber),
    seasonNumber: ref.seasonNumber,
    still: episode?.stillImage ?? '',
    sub: signedIn && mark === 'next' ? 'Next up' : null,
    title: episode?.title || `Episode ${ref.episodeNumber}`,
  };
}
