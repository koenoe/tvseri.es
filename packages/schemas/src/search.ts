import * as v from 'valibot';

import { readonlyArray, readonlyObject } from './readonly';
import { TvSeriesSchema } from './tv-series';

/** A person in the search panel: a round face, a name and what they're known for */
const SearchPersonSchema = readonlyObject({
  id: v.number(),
  image: v.string(),
  knownFor: readonlyArray(v.string()),
  knownForDepartment: v.optional(v.string()),
  name: v.string(),
  slug: v.string(),
});

export type SearchPerson = v.InferOutput<typeof SearchPersonSchema>;

/** `GET /search?q=`: shows and people, each best match first */
export const SearchResultsSchema = readonlyObject({
  /** Which block holds the overall best match (it's listed first, Enter opens it) */
  best: v.nullable(v.picklist(['people', 'series'])),
  people: readonlyArray(SearchPersonSchema),
  series: readonlyArray(TvSeriesSchema),
});

export type SearchResults = v.InferOutput<typeof SearchResultsSchema>;
