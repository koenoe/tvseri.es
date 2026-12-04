import * as v from 'valibot';

/**
 * Responses for the person page: links, merged credits, career,
 * collaborators, family and awards, Known for and the viewer's watched
 * line. Each answer is a schema (unknown keys stripped) that the API's
 * route tests parse; the types are their outputs.
 */

/** A list in an answer: read-only, like the rest of the answer */
const list = <TItem extends v.GenericSchema>(item: TItem) =>
  v.pipe(v.array(item), v.readonly());

const PersonLinkTypeSchema = v.picklist([
  'imdb',
  'instagram',
  'x',
  'tiktok',
  'youtube',
  'wikidata',
]);

export type PersonLinkType = v.InferOutput<typeof PersonLinkTypeSchema>;

const PersonLinkSchema = v.object({
  id: v.string(),
  type: PersonLinkTypeSchema,
  url: v.string(),
});

export type PersonLink = Readonly<v.InferOutput<typeof PersonLinkSchema>>;

/** `GET /person/:id/external-ids`: the Socials row, in a fixed order */
export const PersonLinksSchema = v.object({
  links: list(PersonLinkSchema),
});

export type PersonLinks = Readonly<v.InferOutput<typeof PersonLinksSchema>>;

const PersonShowUpcomingSchema = v.object({
  date: v.optional(v.string()),
  /** `dated` has a `date` ("Premieres Jun 12"), `in-development` has none */
  state: v.picklist(['dated', 'in-development']),
});

/** One show of a person, cast and crew credits merged */
const PersonShowSchema = v.object({
  characters: list(v.string()),
  /**
   * Episodes per crew job ("Directed 2 episodes"), one entry per distinct
   * job in the order they first appear: the most TMDB gives for that job on
   * the show, 0 when missing. Only set when the show has crew credits.
   */
  crewJobs: v.optional(
    list(v.object({ episodeCount: v.number(), job: v.string() })),
  ),
  /** Episodes he is credited in (the most of his credits for the show) */
  episodeCount: v.number(),
  /** YYYY-MM-DD; absent when unknown */
  firstAirDate: v.optional(v.string()),
  id: v.number(),
  isCast: v.boolean(),
  isCrew: v.boolean(),
  /** Cast, one episode: the "Guest roles" filter */
  isGuest: v.boolean(),
  /** A character marked "(voice)": the Voice filter */
  isVoice: v.boolean(),
  jobs: list(v.string()),
  name: v.string(),
  /** TMDB's popularity, Known for's tie-break */
  popularity: v.optional(v.number()),
  /** Empty when TMDB has no poster */
  posterImage: v.string(),
  /** The quiet line under the title: the characters, else the jobs */
  role: v.string(),
  slug: v.string(),
  upcoming: v.optional(PersonShowUpcomingSchema),
  /** TMDB's vote count for the show: how widely seen it is (Known for) */
  voteCount: v.optional(v.number()),
  year: v.optional(v.number()),
});

export type PersonShow = Readonly<v.InferOutput<typeof PersonShowSchema>>;

/** The filter pills of the Shows list */
const PersonShowCountsSchema = v.object({
  acting: v.number(),
  /** shows + upcoming, without `self` */
  all: v.number(),
  behindTheCamera: v.number(),
  guest: v.number(),
  self: v.number(),
  upcoming: v.number(),
  voice: v.number(),
});

export type PersonShowCounts = Readonly<
  v.InferOutput<typeof PersonShowCountsSchema>
>;

/** `GET /person/:id/shows` */
export const PersonShowsSchema = v.object({
  counts: PersonShowCountsSchema,
  /** "As himself": talk shows, award shows, documentaries; newest first */
  self: list(PersonShowSchema),
  /** Newest first, undated last */
  shows: list(PersonShowSchema),
  /** Upcoming group: dated (soonest first), then in development */
  upcoming: list(PersonShowSchema),
});

export type PersonShows = Readonly<v.InferOutput<typeof PersonShowsSchema>>;

/** Bar weight by episode count: 1-5 = 1, 6-20 = 2, 21+ = 3 */
const PersonCareerWeightSchema = v.picklist([1, 2, 3]);

export type PersonCareerWeight = v.InferOutput<typeof PersonCareerWeightSchema>;

/** One row of the Career chart: a series, years across */
const PersonCareerRowSchema = v.object({
  /** First and last year the show aired (a person's own span is not in TMDB) */
  endYear: v.number(),
  episodeCount: v.number(),
  id: v.number(),
  name: v.string(),
  /** Still airing: the bar runs to today */
  ongoing: v.boolean(),
  /** Character, else jobs: the hover caption */
  role: v.string(),
  slug: v.string(),
  startYear: v.number(),
  weight: PersonCareerWeightSchema,
  /**
   * The years the show aired, ascending, within `startYear`..`endYear`: a
   * year without a season is a break in the bar. Absent when TMDB has no
   * seasons (draw one continuous bar).
   */
  years: v.optional(list(v.number())),
});

export type PersonCareerRow = Readonly<
  v.InferOutput<typeof PersonCareerRowSchema>
>;

/** Announced work past "Today": no years, pink */
const PersonCareerUpcomingSchema = v.object({
  /** YYYY-MM-DD, only when `state` is `dated` */
  date: v.optional(v.string()),
  episodeCount: v.number(),
  id: v.number(),
  name: v.string(),
  role: v.string(),
  slug: v.string(),
  state: v.picklist(['dated', 'in-development']),
});

const PersonCareerGuestTickSchema = v.object({
  id: v.number(),
  name: v.string(),
  year: v.number(),
});

/** `GET /person/:id/career`: the Career chart */
export const PersonCareerSchema = v.object({
  /** The "Guest roles" row: one tick per one-off role */
  guest: v.object({
    count: v.number(),
    firstYear: v.optional(v.number()),
    lastYear: v.optional(v.number()),
    ticks: list(PersonCareerGuestTickSchema),
  }),
  /** Series (not guest roles), oldest start first */
  rows: list(PersonCareerRowSchema),
  upcoming: list(PersonCareerUpcomingSchema),
});

export type PersonCareer = Readonly<v.InferOutput<typeof PersonCareerSchema>>;

/** A person who shares shows with the person */
const PersonCollaboratorSchema = v.object({
  /** As cast: their character with the most episodes across the shared shows, self roles left out ("Lois") */
  character: v.optional(v.string()),
  /** Number of the person's shows they are in too (2 or more) */
  count: v.number(),
  /** Episodes they share across those shows */
  episodeCount: v.number(),
  id: v.number(),
  image: v.string(),
  name: v.string(),
  /** "Actor", or the job they share most ("Director", "Writer") */
  role: v.string(),
  showIds: list(v.number()),
  slug: v.string(),
});

export type PersonCollaborator = Readonly<
  v.InferOutput<typeof PersonCollaboratorSchema>
>;

/** `GET /person/:id/collaborators`, most shows first */
export const PersonCollaboratorsSchema = v.object({
  collaborators: list(PersonCollaboratorSchema),
});

export type PersonCollaborators = Readonly<
  v.InferOutput<typeof PersonCollaboratorsSchema>
>;

const PersonSpouseSchema = v.object({
  /** Years of the marriage; no `endYear` = still married as far as known */
  endYear: v.optional(v.number()),
  /** Wikidata item id */
  id: v.string(),
  name: v.string(),
  /** Person-page slug, only with `tmdbId` */
  slug: v.optional(v.string()),
  startYear: v.optional(v.number()),
  /** TMDB person id, only when Wikidata knows it (P4985) */
  tmdbId: v.optional(v.number()),
});

export type PersonSpouse = Readonly<v.InferOutput<typeof PersonSpouseSchema>>;

const PersonChildSchema = v.object({
  id: v.string(),
  name: v.string(),
  relation: v.picklist(['daughter', 'son', 'child']),
  /** Person-page slug, only with `tmdbId` */
  slug: v.optional(v.string()),
  /** TMDB person id, only when Wikidata knows it (P4985) */
  tmdbId: v.optional(v.number()),
});

export type PersonChild = Readonly<v.InferOutput<typeof PersonChildSchema>>;

const PersonFamilySchema = v.object({
  children: list(PersonChildSchema),
  /** Oldest marriage first */
  spouses: list(PersonSpouseSchema),
});

export type PersonFamily = Readonly<v.InferOutput<typeof PersonFamilySchema>>;

const PersonAwardSchema = v.object({
  /** Wikidata label, e.g. "Tony Award for Best Actor in a Play" */
  award: v.string(),
  /** The family it counts under: "Emmy", "Tony", "Golden Globe"... */
  group: v.string(),
  won: v.boolean(),
  /** The work it was for, when Wikidata knows */
  work: v.optional(v.string()),
  year: v.optional(v.number()),
});

export type PersonAward = Readonly<v.InferOutput<typeof PersonAwardSchema>>;

const PersonAwardGroupSchema = v.object({
  name: v.string(),
  nominations: v.number(),
  wins: v.number(),
});

export type PersonAwardGroup = Readonly<
  v.InferOutput<typeof PersonAwardGroupSchema>
>;

const PersonAwardsSchema = v.object({
  /** Most wins first */
  groups: list(PersonAwardGroupSchema),
  /** Every award, wins first then newest: the "All nominations" page */
  items: list(PersonAwardSchema),
  /** Nominations that did not become a win */
  nominations: v.number(),
  /** wins + nominations: "All 87 nominations" */
  total: v.number(),
  wins: v.number(),
});

export type PersonAwards = Readonly<v.InferOutput<typeof PersonAwardsSchema>>;

/**
 * `GET /person/:id/family-and-awards` (Wikidata, matched on the IMDb id).
 * Each part is `null` when Wikidata has nothing: show it only when present.
 */
export const PersonFamilyAndAwardsSchema = v.object({
  awards: v.nullable(PersonAwardsSchema),
  /** Wikidata didn't answer: both halves are empty for now (`no-store`) */
  degraded: v.optional(v.literal(true)),
  family: v.nullable(PersonFamilySchema),
});

export type PersonFamilyAndAwards = Readonly<
  v.InferOutput<typeof PersonFamilyAndAwardsSchema>
>;

/** The viewer's progress in one of the person's shows */
const PersonWatchedItemSchema = v.object({
  /** Episodes he is credited in (0 when TMDB has no count) */
  episodeCount: v.number(),
  /** Episodes the viewer watched, at most the episodes he is credited in */
  episodesWatched: v.number(),
  seriesId: v.number(),
  /** `watched` = the show is finished, `in-progress` = some episodes */
  state: v.picklist(['watched', 'in-progress']),
});

export type PersonWatchedItem = Readonly<
  v.InferOutput<typeof PersonWatchedItemSchema>
>;

/**
 * `GET /me/person/:id/watched` (`private, no-store`): "Watched 74 episodes,
 * 3 of 67 shows" and the per-show marks. Shows he only appears in as
 * himself are not counted.
 */
export const PersonWatchedSchema = v.object({
  /** Sum of `episodesWatched` */
  episodes: v.number(),
  /** Most episodes first */
  items: list(PersonWatchedItemSchema),
  /** Of his shows (merged credits, upcoming included, no "Self") the viewer watched at least one episode of */
  shows: v.number(),
  /** His shows: `counts.all` of `/person/:id/shows` */
  totalShows: v.number(),
});

export type PersonWatched = Readonly<v.InferOutput<typeof PersonWatchedSchema>>;

/** The fields every Known for item has */
const KNOWN_FOR_ITEM = {
  id: v.number(),
  /** The part: the characters, the crew work ("Created, wrote 2 episodes"), or "Film" */
  line1: v.string(),
  /** The extent: "62 episodes", else the year; '' when neither is known */
  line2: v.string(),
  posterImage: v.string(),
  title: v.string(),
};

/**
 * One poster of Known for: a series links to its page (`slug`); a film is
 * shown, never linked
 */
const PersonKnownForItemSchema = v.variant('kind', [
  v.object({ kind: v.literal('series'), slug: v.string(), ...KNOWN_FOR_ITEM }),
  v.object({ kind: v.literal('film'), ...KNOWN_FOR_ITEM }),
]);

export type PersonKnownForItem = Readonly<
  v.InferOutput<typeof PersonKnownForItemSchema>
>;

/**
 * `GET /person/:id/known-for/ranked`: his five most widely seen works,
 * ranked by the API (`rankKnownFor`), most reach first
 */
export const PersonKnownForSchema = v.object({
  items: list(PersonKnownForItemSchema),
});

export type PersonKnownFor = Readonly<
  v.InferOutput<typeof PersonKnownForSchema>
>;
