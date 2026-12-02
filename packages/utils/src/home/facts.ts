import type { DidYouKnowFact, TvSeries } from '@tvseri.es/schemas';
import { isOver } from '../series/status';

type FactType = DidYouKnowFact['type'];

const DEFAULT_RUNTIME = 45;

/** First in the deck on a tie: the deck order */
const ORDER: ReadonlyArray<FactType> = ['hours', 'episodes', 'years'];

/** An episode's length in minutes: the last aired one's, else 45 */
export const runtimeOf = (series: TvSeries) =>
  series.lastEpisodeToAir?.runtime || DEFAULT_RUNTIME;

/**
 * Minutes an episode by a show's length (the series facts' total, each
 * episode's own runtime summed) over its episodes, unrounded: times the
 * episodes it gives that total back, so Binge, Did you know, the Library and
 * Duration all show the same length. Undefined without a total.
 */
export const minutesPerEpisode = (
  facts:
    | Readonly<{ numberOfEpisodes: number; totalRuntime: number | null }>
    | undefined,
) =>
  facts?.totalRuntime && facts.numberOfEpisodes > 0
    ? facts.totalRuntime / facts.numberOfEpisodes
    : undefined;

/** Years from first to last air date: only once nothing is left to air */
const yearsOnAir = (series: TvSeries) =>
  isOver(series) && series.lastAirDate && series.firstAirDate
    ? new Date(series.lastAirDate).getUTCFullYear() -
      new Date(series.firstAirDate).getUTCFullYear()
    : 0;

const factOf = (
  series: TvSeries,
  type: FactType,
  episodeRuntime: number,
): DidYouKnowFact => {
  switch (type) {
    case 'years':
      return { episodeRuntime, series, type, value: yearsOnAir(series) };
    case 'episodes':
      return { episodeRuntime, series, type, value: series.numberOfEpisodes };
    case 'hours':
      return {
        episodeRuntime,
        series,
        type,
        // The minutes rounded first: an unrounded runtime times the
        // episodes may land a hair under the total's half hour
        value: Math.round(
          Math.round(series.numberOfEpisodes * episodeRuntime) / 60,
        ),
      };
  }
};

/**
 * The types in order, each show taking the type least used so far (the
 * deck order on a tie) that its neighbour before it doesn't have; with
 * `wrap`, the last one's neighbour is also the first. Backs up a show when
 * a later one is left without a type, so it finds the first such deal
 * there is; none (an odd deck with no years to tell can't alternate round
 * the circle): undefined.
 */
function deal(
  fits: ReadonlyArray<ReadonlyArray<FactType>>,
  wrap: boolean,
): ReadonlyArray<FactType> | undefined {
  const used = new Map<FactType, number>();
  const types: FactType[] = [];
  const place = (index: number): boolean => {
    if (index === fits.length) {
      return true;
    }
    const closes = wrap && index > 0 && index === fits.length - 1;
    const options = fits[index]!.filter(
      (type) => type !== types[index - 1] && !(closes && type === types[0]),
    ).sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0));
    for (const type of options) {
      types.push(type);
      used.set(type, (used.get(type) ?? 0) + 1);
      if (place(index + 1)) {
        return true;
      }
      types.pop();
      used.set(type, (used.get(type) ?? 0) - 1);
    }
    return false;
  };
  return place(0) ? types : undefined;
}

/**
 * Did you know's deck: one fact per show, in the shows' order, the types
 * alternating, also round the circle ("Another" wraps, so the last one's
 * neighbour is the first) whenever it can: an even deck, or one with a
 * show that can tell years. Each show takes the type least used so far;
 * years only for a show that is over (`isOver`) and ran two years or more.
 * Where the circle can't close (three running shows), only the wrap
 * repeats: hours and episodes fit every show.
 *
 * `meanRuntime`: a show's minutes an episode by its id (`minutesPerEpisode`
 * of its series facts), which every fact carries; a show without one is
 * timed by its last episode, often a long finale (The Wire's 93 minutes made
 * its 60 hours 94).
 */
export function factDeck(
  shows: ReadonlyArray<TvSeries>,
  meanRuntime: (id: number) => number | null | undefined = () => null,
): ReadonlyArray<DidYouKnowFact> {
  const fits = shows.map((series) =>
    ORDER.filter((type) => type !== 'years' || yearsOnAir(series) >= 2),
  );
  const types = deal(fits, true) ?? deal(fits, false) ?? [];
  return shows.map((series, index) =>
    factOf(series, types[index]!, meanRuntime(series.id) || runtimeOf(series)),
  );
}
