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
 * `GET /me/home/because-you-watched` and `/me/home/if-you-liked`: shows like
 * the row's show, minus the viewer's library; `source` null (`items` empty)
 * without a show to start from.
 */
export const BecauseYouWatchedSchema = readonlyObject({
  items: readonlyArray(PickItemSchema),
  source: v.nullable(
    readonlyObject({
      /** Where the pick came from: a favourite or a finished show */
      from: v.picklist(['favorite', 'watched']),
      id: v.number(),
      series: TvSeriesSchema,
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
  /** The next three big premieres, for the Countdown */
  countdown: readonlyObject({
    /** The first one is 3 days away or less: it takes the feature slot */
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

const BingeShowSchema = readonlyObject({
  episodeRuntime: v.number(),
  /** Aired episodes, the sum of `seasons` */
  numberOfEpisodes: v.number(),
  /** Aired episodes per regular season, in season order: [10, 8, 8] */
  seasons: readonlyArray(v.number()),
  series: TvSeriesSchema,
  totalMinutes: v.number(),
});

export type BingeShow = v.InferOutput<typeof BingeShowSchema>;

/** Where an archive show stands in the all-time top rated list */
const ArchiveStandingSchema = readonlyObject({
  /** No show in the same bucket is older (by first air year) */
  oldest: v.boolean(),
  /** 1-based position in the all-time top rated list */
  rank: v.number(),
  /** The bucket the rank rounds up to: "Top 5 all time" */
  top: v.picklist([5, 10, 20]),
});

export type ArchiveStanding = v.InferOutput<typeof ArchiveStandingSchema>;

const DidYouKnowFactSchema = readonlyObject({
  /**
   * Minutes an episode, unrounded: the series facts' total over its episodes,
   * else the last episode's. Hours are episodes times it, so a sentence stating
   * both agrees, as does the show's length elsewhere. Absent from decks cached
   * before it existed.
   */
  episodeRuntime: v.optional(v.number()),
  series: TvSeriesSchema,
  type: v.picklist(['episodes', 'hours', 'years']),
  value: v.number(),
});

export type DidYouKnowFact = v.InferOutput<typeof DidYouKnowFactSchema>;

const archivePickEntries = {
  /** Its place in the all-time top rated list; null when outside the top 20 */
  allTime: v.nullable(ArchiveStandingSchema),
  /** 1 = the best rated of the old shows */
  rank: v.number(),
  series: TvSeriesSchema,
  yearsOld: v.number(),
};

const ArchivePickSchema = readonlyObject(archivePickEntries);

export type ArchivePick = v.InferOutput<typeof ArchivePickSchema>;

const stillsPickEntries = {
  season: readonlyObject({
    airDate: v.string(),
    numberOfEpisodes: v.number(),
    posterImage: v.string(),
    seasonNumber: v.number(),
  }),
  series: TvSeriesSchema,
  stills: readonlyArray(SeasonStillSchema),
};

const StillsPickSchema = readonlyObject(stillsPickEntries);

export type StillsPick = v.InferOutput<typeof StillsPickSchema>;

/** The feature of the day (the Countdown takes the slot when a big premiere is near) */
const FeatureSchema = v.pipe(
  v.variant('kind', [
    v.object({
      ...archivePickEntries,
      /**
       * The next shows of the day's pool, in order: the web takes the
       * first one no row above it on Home already draws
       */
      alternates: v.optional(readonlyArray(ArchivePickSchema)),
      kind: v.literal('archive'),
    }),
    v.object({
      episodeRuntime: v.number(),
      kind: v.literal('binge'),
      numberOfEpisodes: v.number(),
      series: TvSeriesSchema,
      /** The shows to compare (≤ 4), the day's pick (`series`) first */
      shows: readonlyArray(BingeShowSchema),
      totalMinutes: v.number(),
    }),
    v.object({
      kind: v.literal('countdown'),
      premieres: readonlyArray(PremiereSchema),
    }),
    v.object({
      facts: readonlyArray(DidYouKnowFactSchema),
      kind: v.literal('did-you-know'),
    }),
    v.object({
      ...stillsPickEntries,
      /** The next show whose season passes the rule, as `archive`'s */
      alternates: v.optional(readonlyArray(StillsPickSchema)),
      kind: v.literal('stills'),
    }),
  ]),
  v.readonly(),
);

export type Feature = v.InferOutput<typeof FeatureSchema>;

/** `GET /home/feature?date=` */
export const FeatureOfTheDaySchema = readonlyObject({
  date: v.string(),
  feature: FeatureSchema,
});

export type FeatureOfTheDay = v.InferOutput<typeof FeatureOfTheDaySchema>;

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

const ConnectedPersonSchema = readonlyObject({
  /** The roles they played in the show before and after them in the chain */
  characters: readonlyArray(v.string()),
  id: v.number(),
  image: v.string(),
  name: v.string(),
  slug: v.string(),
});

export type ConnectedPerson = v.InferOutput<typeof ConnectedPersonSchema>;

const ConnectedNodeSchema = v.pipe(
  v.variant('type', [
    v.object({ person: ConnectedPersonSchema, type: v.literal('person') }),
    v.object({ series: TvSeriesSchema, type: v.literal('show') }),
  ]),
  v.readonly(),
);

/**
 * A chain show, person, show, person, show: from a start show through a
 * show in between to a show the start shares no cast member with
 */
const ConnectedPathSchema = readonlyObject({
  nodes: readonlyArray(ConnectedNodeSchema),
  steps: v.literal(2),
});

export type ConnectedPath = v.InferOutput<typeof ConnectedPathSchema>;

/**
 * `GET /home/connected?from=&date=`: the paths from one start show, best
 * first, the same for everyone that day (the web leaves out the paths whose
 * end is in the viewer's lists)
 */
export const ConnectedFromSchema = readonlyObject({
  date: v.string(),
  /** The start show's id */
  from: v.number(),
  paths: readonlyArray(ConnectedPathSchema),
});

export type ConnectedFrom = v.InferOutput<typeof ConnectedFromSchema>;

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
   * a toy stored before them, and never sent on to a page.
   */
  others: v.optional(readonlyArray(TvSeriesSchema)),
  series: TvSeriesSchema,
});

export type WhatsOnChannel = v.InferOutput<typeof WhatsOnChannelSchema>;

const WherePlaceSchema = readonlyObject({
  lat: v.number(),
  lng: v.number(),
  name: v.string(),
  /** Other shows set there, for "More set in {name}"; empty when there is one */
  others: readonlyArray(TvSeriesSchema),
  /** The day's pick */
  series: TvSeriesSchema,
  slug: v.string(),
});

export type WherePlace = v.InferOutput<typeof WherePlaceSchema>;

/** One side of a Versus pair: only what the card draws */
const VersusSideSchema = readonlyObject({
  /** Aired episodes, all seasons */
  episodes: v.number(),
  id: v.number(),
  /** The poster (TMDB URL, as `TvSeries.posterImage`) */
  posterImage: v.string(),
  /** Seasons with an aired episode */
  seasons: v.number(),
  slug: v.string(),
  title: v.string(),
  /** TMDB's vote average out of ten, to one decimal (8.4); 0 unrated */
  voteAverage: v.number(),
  /** "2017–2020", "2020", "2014–" (`formatSeriesYears`) */
  years: v.string(),
});

export type VersusSide = v.InferOutput<typeof VersusSideSchema>;

/** Two similar, well-known series face to face */
const VersusPairSchema = readonlyObject({
  left: VersusSideSchema,
  right: VersusSideSchema,
});

export type VersusPair = v.InferOutput<typeof VersusPairSchema>;

/** The toy of the day (signed-in "If you liked X" is `/me/home/if-you-liked`) */
const ToySchema = v.pipe(
  v.variant('kind', [
    v.object({
      kind: v.literal('connected-by'),
      paths: readonlyArray(ConnectedPathSchema),
    }),
    v.object({
      kind: v.literal('versus'),
      /** The day's deck, the same for everyone; the web leaves out pairs the viewer has seen */
      pairs: readonlyArray(VersusPairSchema),
    }),
    v.object({
      channels: readonlyArray(WhatsOnChannelSchema),
      kind: v.literal('whats-on'),
    }),
    v.object({
      /** The place the day starts on */
      featured: v.string(),
      kind: v.literal('where-set'),
      places: readonlyArray(WherePlaceSchema),
    }),
  ]),
  v.readonly(),
);

export type Toy = v.InferOutput<typeof ToySchema>;

/** `GET /home/toy?date=` */
export const ToyOfTheDaySchema = readonlyObject({
  date: v.string(),
  toy: ToySchema,
});

export type ToyOfTheDay = v.InferOutput<typeof ToyOfTheDaySchema>;

/** `GET /me/home/spotlight-lines?ids=`: one line or null per requested id */
export const SpotlightLinesSchema = readonlyObject({
  lines: readonlyRecord(v.string(), v.nullable(SpotlightLineSchema)),
});

export type SpotlightLines = v.InferOutput<typeof SpotlightLinesSchema>;
