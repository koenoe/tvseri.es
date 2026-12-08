import * as v from 'valibot';

/** A series result: the poster tile the search sheet draws */
const AppSearchSeriesSchema = v.strictObject({
  hasAired: v.boolean(),
  id: v.number(),
  /** TMDB's poster URL, '' without one */
  poster: v.string(),
  title: v.string(),
  /** The first air year, '' when unknown */
  year: v.string(),
});

/** A person result: the face, the role and two titles they're known for */
const AppSearchPersonSchema = v.strictObject({
  id: v.number(),
  /** TMDB's profile URL, '' without one */
  image: v.string(),
  /** "Breaking Bad, Isle of Dogs", '' without any */
  knownFor: v.string(),
  name: v.string(),
  /** "Actor", "Director"; '' when TMDB names no department */
  role: v.string(),
});

/**
 * `GET /api/app/search?q=`: the web overlay's results (`buildSections`), as
 * words. `first` is the block holding the best match, drawn first so the
 * first result is what the keyboard's Search key opens. `status` is the
 * line under the field, null while there are results.
 */
export const AppSearchSchema = v.strictObject({
  first: v.picklist(['people', 'series']),
  people: v.array(AppSearchPersonSchema),
  /** The query as the server searched it (normalised), '' for none */
  query: v.string(),
  series: v.array(AppSearchSeriesSchema),
  /** "Nothing for “zzz”"; null with results or without a query */
  status: v.nullable(v.string()),
});

export type AppSearch = v.InferOutput<typeof AppSearchSchema>;

/** A member matched by exact `@handle` lookup */
const AppSearchMemberSchema = v.strictObject({
  id: v.string(),
  username: v.string(),
});

/**
 * `GET /api/app/search/me?q=`: the signed-in viewer's overlay on top of
 * `/api/app/search`: exact `@handle` member matches and the viewer's watched
 * series ids for the Watched poster badge.
 */
export const AppSearchMeSchema = v.strictObject({
  members: v.array(AppSearchMemberSchema),
  watchedIds: v.array(v.number()),
});

export type AppSearchMe = v.InferOutput<typeof AppSearchMeSchema>;
