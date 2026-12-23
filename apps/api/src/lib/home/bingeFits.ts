import type { BingePick, BingeWallKey, SeriesFacts } from '@tvseri.es/schemas';
import {
  allOutSeasonsAt,
  isOver,
  type ShowState,
  seasonCountAt,
} from '@tvseri.es/utils';

/** A pick before its picture is read */
export type BingeFit = Omit<BingePick, 'series'>;
export type PlacedFit = Readonly<{ fit: BingeFit; key: BingeWallKey }>;

const HOUR = 60;

/**
 * The time each wall is for, in minutes, shortest first. Everyone's picks
 * keep to their band, so a wall's pictures are of a size; the gaps between
 * are lengths no wall's name is right for.
 */
const BANDS: ReadonlyArray<
  Readonly<{ from: number; key: BingeWallKey; to: number }>
> = [
  { from: 1.5 * HOUR, key: 'tonight', to: 4.25 * HOUR },
  { from: 5 * HOUR, key: 'weekend', to: 10 * HOUR },
  { from: 20 * HOUR, key: 'month', to: 50 * HOUR },
  { from: 55 * HOUR, key: 'season', to: 80 * HOUR },
];

/** A single short episode is Continue watching's, not a night's */
const LEAST_MINUTES = 45;

/** The wall whose band a length falls in */
const bandFor = (minutes: number) =>
  BANDS.find(({ from, to }) => minutes >= from && minutes <= to)?.key;

/** A member's own is never too short for a wall: the first long enough */
const firstLongEnough = (minutes: number) =>
  minutes < LEAST_MINUTES
    ? undefined
    : BANDS.find(({ to }) => minutes <= to)?.key;

type Part = Omit<BingeFit, 'own'>;

/**
 * Minutes an episode by a series' length (the facts' total, each episode's
 * own runtime summed), unrounded: times its episodes it gives that total
 * back, so a wall, the Library and Duration all show the same length.
 * Undefined without a total.
 */
const minutesPerEpisode = ({ numberOfEpisodes, totalRuntime }: SeriesFacts) =>
  totalRuntime && numberOfEpisodes > 0
    ? totalRuntime / numberOfEpisodes
    : undefined;

/** The first season, once all of it is out */
function firstSeason(facts: SeriesFacts, now: number): Part | null {
  const season = facts.seasons.find(({ seasonNumber }) => seasonNumber === 1);
  const each = minutesPerEpisode(facts);
  return season && each && allOutSeasonsAt(facts, now).has(1)
    ? {
        covers: { kind: 'season', season: 1 },
        episodes: season.episodeCount,
        minutes: Math.round(season.episodeCount * each),
      }
    : null;
}

/** All of a series that is over; one of a single season is that season */
function wholeSeries(facts: SeriesFacts, now: number): Part | null {
  const seasons = seasonCountAt(facts, now);
  return facts.totalRuntime && seasons > 1 && isOver(facts)
    ? {
        covers: { kind: 'series', seasons },
        episodes: facts.numberOfEpisodes,
        minutes: Math.round(facts.totalRuntime),
      }
    : null;
}

const placed = (
  part: Part | null,
  own: BingeFit['own'],
  wallFor: (minutes: number) => BingeWallKey | undefined,
): PlacedFit | null => {
  const key = part && wallFor(part.minutes);
  return part && key ? { fit: { ...part, own }, key } : null;
};

const partsOf = (facts: SeriesFacts, now: number) => [
  wholeSeries(facts, now),
  firstSeason(facts, now),
];

/** A series for everyone: all of it, its first season, or both on two walls */
export const everyonesFits = (
  facts: SeriesFacts,
  now: number,
): ReadonlyArray<PlacedFit> =>
  partsOf(facts, now).flatMap((part) => placed(part, null, bandFor) ?? []);

/** A series on their watchlist, the same parts of it */
export const membersFits = (
  facts: SeriesFacts,
  now: number,
): ReadonlyArray<PlacedFit> =>
  partsOf(facts, now).flatMap(
    (part) => placed(part, 'watchlist', firstLongEnough) ?? [],
  );

/**
 * What is left of the season they're in, or all of the next one when they're
 * between two; nothing while it still airs, as it couldn't be finished
 */
export function restOfSeason({
  allOut,
  facts,
  nextUp,
  unwatched,
}: Pick<
  ShowState,
  'allOut' | 'facts' | 'nextUp' | 'unwatched'
>): PlacedFit | null {
  const each = minutesPerEpisode(facts);
  if (!nextUp || !each || !allOut.has(nextUp.season)) {
    return null;
  }
  const { season } = nextUp;
  const episodes = unwatched.filter((ref) => ref.season === season).length;
  const all = facts.seasons.find(({ seasonNumber }) => seasonNumber === season);
  return placed(
    {
      covers: {
        kind: episodes === all?.episodeCount ? 'season' : 'rest',
        season,
      },
      episodes,
      minutes: Math.round(episodes * each),
    },
    'watching',
    firstLongEnough,
  );
}
