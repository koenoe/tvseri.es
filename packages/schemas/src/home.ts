import * as v from 'valibot';

import { GenreSchema } from './genre';
import { readonlyArray, readonlyObject, readonlyRecord } from './readonly';
import { SpotlightLineSchema } from './spotlightLine';
import { TvSeriesSchema } from './tv-series';

/** Why a show is in a "Because you watched" row */
const PickReasonSchema = readonlyObject({
  kind: v.picklist(['keyword', 'network', 'recommendation']),
  /** "Apple TV", "Dystopia"; empty for a plain recommendation */
  label: v.string(),
});

export type PickReason = v.InferOutput<typeof PickReasonSchema>;

const PickItemSchema = readonlyObject({
  reason: PickReasonSchema,
  series: TvSeriesSchema,
});

export type PickItem = v.InferOutput<typeof PickItemSchema>;

/**
 * `GET /me/home/because-you-watched`: shows like the row's show, minus the
 * viewer's library; `source` null (`items` empty) without a show to start from.
 */
export const BecauseYouWatchedSchema = readonlyObject({
  items: readonlyArray(PickItemSchema),
  source: v.nullable(
    readonlyObject({
      /** Where the pick came from: a favourite or a finished show */
      from: v.picklist(['favorite', 'watched']),
      id: v.number(),
      title: v.string(),
    }),
  ),
});

export type BecauseYouWatched = v.InferOutput<typeof BecauseYouWatchedSchema>;

/** `GET /me/home/more-genre`: "Half of your watchlist is Sci-Fi & Fantasy" */
export const MoreGenreSchema = readonlyObject({
  genre: v.nullable(readonlyObject({ id: v.number(), name: v.string() })),
  items: readonlyArray(TvSeriesSchema),
  /** Watchlist shows (of those sampled) in the genre, and how many were sampled */
  share: readonlyObject({ matching: v.number(), sampled: v.number() }),
});

export type MoreGenre = v.InferOutput<typeof MoreGenreSchema>;

const PremiereKindSchema = v.picklist(['new-series', 'season-premiere']);

export type PremiereKind = v.InferOutput<typeof PremiereKindSchema>;

const PremiereSchema = readonlyObject({
  /** `YYYY-MM-DD` */
  date: v.string(),
  /** Whole days from the day the list was built (0 = tonight) */
  daysAway: v.number(),
  /** Big enough for the Countdown (see BIG_PREMIERE in the API) */
  isBig: v.boolean(),
  kind: PremiereKindSchema,
  /** All episodes on one day, or spread over weeks; null when TMDB can't tell */
  release: v.nullable(v.picklist(['full-season', 'weekly'])),
  seasonNumber: v.number(),
  series: TvSeriesSchema,
});

export type Premiere = v.InferOutput<typeof PremiereSchema>;

/** `GET /premieres`: new shows and season premieres in the next 60 days */
export const PremieresSchema = readonlyObject({
  /** The next three big premieres, for the Countdown, each with its backdrop's colour */
  countdown: readonlyObject({
    /** The first one is 3 days away or less: it takes One season in stills' place */
    isDue: v.boolean(),
    items: readonlyArray(PremiereSchema),
  }),
  /** `YYYY-MM-DD` the list was computed for */
  date: v.string(),
  items: readonlyArray(PremiereSchema),
});

export type Premieres = v.InferOutput<typeof PremieresSchema>;

/**
 * One episode image as TMDB lists it, with what the quality rule looks at
 * (the API's input to Season in stills, never an answer)
 */
export type EpisodeStill = Readonly<{
  aspectRatio: number;
  height: number;
  path: string;
  voteAverage: number;
  voteCount: number;
  width: number;
}>;

const SeasonStillSchema = readonlyObject({
  episodeNumber: v.number(),
  /** w300 */
  image: v.string(),
  title: v.string(),
});

const StillsPickSchema = readonlyObject({
  season: readonlyObject({
    airDate: v.string(),
    numberOfEpisodes: v.number(),
    posterImage: v.string(),
    seasonNumber: v.number(),
  }),
  series: TvSeriesSchema,
  stills: readonlyArray(SeasonStillSchema),
});

export type StillsPick = v.InferOutput<typeof StillsPickSchema>;

/** `GET /home/stills?date=`: One season in stills */
export const StillsOfTheDaySchema = readonlyObject({
  date: v.string(),
  /**
   * The day's season, then a spare: the web takes the first one whose series
   * no row above it on Home already draws
   */
  picks: readonlyArray(StillsPickSchema),
});

export type StillsOfTheDay = v.InferOutput<typeof StillsOfTheDaySchema>;

/** What to binge's walls, shortest first: how long you have */
export const BINGE_WALL_KEYS = [
  'tonight',
  'weekend',
  'month',
  'season',
] as const;

const BingeWallKeySchema = v.picklist(BINGE_WALL_KEYS);

export type BingeWallKey = v.InferOutput<typeof BingeWallKeySchema>;

/** A series as a picture on the wall draws it: only that, never its details */
const BingeSeriesSchema = readonlyObject({
  /** The picture's shade; '#000000' when it isn't known (`TvSeries.backdropColor`) */
  backdropColor: v.string(),
  backdropImage: v.string(),
  genres: readonlyArray(GenreSchema),
  id: v.number(),
  /** Without words, for a tall tile (the title is drawn over it); '' when TMDB has none */
  posterImage: v.string(),
  slug: v.string(),
  title: v.string(),
  titleTreatmentAspectRatio: v.optional(v.number()),
  titleTreatmentImage: v.optional(v.string()),
});

export type BingeSeries = v.InferOutput<typeof BingeSeriesSchema>;

const BingePickSchema = readonlyObject({
  /** What the minutes cover: a season, what is left of one, or every season */
  covers: v.pipe(
    v.variant('kind', [
      v.object({ kind: v.literal('season'), season: v.number() }),
      v.object({ kind: v.literal('rest'), season: v.number() }),
      v.object({ kind: v.literal('series'), seasons: v.number() }),
    ]),
    v.readonly(),
  ),
  episodes: v.number(),
  /** Whole minutes for all of them */
  minutes: v.number(),
  /** Why it is this member's: on their watchlist, or a series they're in; null for everyone's */
  own: v.nullable(v.picklist(['watching', 'watchlist'])),
  series: BingeSeriesSchema,
});

export type BingePick = v.InferOutput<typeof BingePickSchema>;

const BingeWallSchema = readonlyObject({
  key: BingeWallKeySchema,
  picks: readonlyArray(BingePickSchema),
});

export type BingeWall = v.InferOutput<typeof BingeWallSchema>;

/**
 * `GET /home/binge-wall?date=` and, for the member's own,
 * `GET /me/home/binge-wall?date=`: what would fill each wall, best first. A
 * series may be up for two walls (its first season tonight, all of it this
 * month) and there are more than a wall draws: `composeBingeWalls` gives
 * each series one place.
 */
export const BingeWallsSchema = readonlyObject({
  date: v.string(),
  walls: readonlyArray(BingeWallSchema),
});

export type BingeWalls = v.InferOutput<typeof BingeWallsSchema>;

const WhatsOnChannelSchema = readonlyObject({
  network: readonlyObject({
    id: v.number(),
    /** The channel's mark on the remote; '' when TMDB has none */
    logo: v.string(),
    /** `icon`: the square service icon; `wordmark`: the network's logo, drawn white */
    logoKind: v.picklist(['icon', 'wordmark']),
    name: v.string(),
    /** The network's wide logo, in the screen's caption in place of its name; '' when TMDB has none */
    wordmark: v.string(),
  }),
  /**
   * The network's next picks, in order: Home takes the first a row above
   * doesn't show, so a channel stays on the remote (`rows.ts`). Absent in
   * a build stored before them, and never sent on to a page.
   */
  others: v.optional(readonlyArray(TvSeriesSchema)),
  series: TvSeriesSchema,
});

export type WhatsOnChannel = v.InferOutput<typeof WhatsOnChannelSchema>;

/** `GET /home/whats-on?date=` */
export const WhatsOnSchema = readonlyObject({
  channels: readonlyArray(WhatsOnChannelSchema),
  date: v.string(),
});

export type WhatsOn = v.InferOutput<typeof WhatsOnSchema>;

/** `GET /me/home/spotlight-lines?ids=`: one line or null per requested id */
export const SpotlightLinesSchema = readonlyObject({
  lines: readonlyRecord(v.string(), v.nullable(SpotlightLineSchema)),
});

export type SpotlightLines = v.InferOutput<typeof SpotlightLinesSchema>;
