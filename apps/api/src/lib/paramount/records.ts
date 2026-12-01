import { chunk } from '@tvseri.es/utils';
import * as v from 'valibot';

import { readFailure } from '@/lib/connections/http';
import type { CookieJar } from '@/lib/connections/jar';
import type { ReadFailure } from '@/lib/connections/reader';

import { CONTENT_ID, SLUG } from './catalogue';
import { LABEL, postGraph } from './client';

/**
 * The member's records. Paramount+ lists no plays, but keeps one record per
 * video: a show's `episodeResumeTimes` (app-shell) names every episode the
 * profile started, with where it stopped, and the Chromecast receiver's
 * `streamHistory` dates the end of a video's last play. Both answer per
 * video, so the market's shows and films are asked about in aliased batches.
 */

/** Shows a show query asks about (measured: 50 aliases a request) */
const SHOWS_PER_CALL = 50;
/** Videos a date query asks about (measured: 100 a POST) */
const DATES_PER_CALL = 100;

/** A started episode: where its last play stopped */
export type Started = Readonly<{ id: string; position: number; slug: string }>;

const ResumeSchema = v.object({
  contentId: v.pipe(v.string(), v.regex(CONTENT_ID)),
  resumeTime: v.number(),
});

/** A show gone from the market answers null (verified); a known one its records */
const ShowHomeSchema = v.nullable(
  v.object({
    show: v.nullable(v.object({ episodeResumeTimes: v.array(ResumeSchema) })),
  }),
);

const SHOW_QUERY_FIELDS =
  'show { episodeResumeTimes { contentId resumeTime } }';

/** The website's own show query, aliased: the slugs as variables, as it sends them */
const showsQuery = (slugs: ReadonlyArray<string>) => {
  const variables = slugs.map((_, at) => `$s${at}: String!`).join(', ');
  const fields = slugs
    .map(
      (_, at) =>
        `s${at}: showHome(slug: $s${at}, userId: $userId) { ${SHOW_QUERY_FIELDS} }`,
    )
    .join(' ');
  return `query ShowRecords($userId: String, ${variables}) { ${fields} }`;
};

export type StartedRead =
  | Readonly<{ ok: true; started: ReadonlyArray<Started> }>
  | Readonly<{ ok: true; outOfTime: true }>
  | ReadFailure;

/**
 * Every episode the profile started, across `slugs`. The query answers for
 * the user id it's given only, and with nothing for any other.
 */
export const readStarted = async ({
  hasTime,
  jar,
  pace,
  slugs,
  userId,
}: Readonly<{
  hasTime: () => boolean;
  jar: CookieJar;
  pace: () => Promise<void>;
  slugs: ReadonlyArray<string>;
  userId: string;
}>): Promise<StartedRead> => {
  const started: Started[] = [];
  let known = 0;
  for (const batch of chunk(
    slugs.filter((slug) => SLUG.test(slug)),
    SHOWS_PER_CALL,
  )) {
    if (!hasTime()) {
      return { ok: true, outOfTime: true };
    }
    await pace();
    const read = await postGraph(jar, 'app-shell', {
      operationName: 'ShowRecords',
      query: showsQuery(batch),
      variables: {
        userId,
        ...Object.fromEntries(batch.map((slug, at) => [`s${at}`, slug])),
      },
    });
    if (!read.ok) {
      return read;
    }
    for (const [at, slug] of batch.entries()) {
      // A missing alias is half an answer: never read as no records
      if (!(`s${at}` in read.data)) {
        console.error(
          `[${LABEL}] the show query left a show out of its answer`,
        );
        return readFailure('changed');
      }
      const parsed = v.safeParse(ShowHomeSchema, read.data[`s${at}`]);
      if (!parsed.success) {
        console.error(`[${LABEL}] the show query answered a show out of shape`);
        return readFailure('changed');
      }
      const show = parsed.output?.show;
      if (!show) {
        continue;
      }
      known += 1;
      for (const { contentId, resumeTime } of show.episodeResumeTimes) {
        // Opened and left at the start: nothing watched
        if (resumeTime > 0) {
          started.push({ id: contentId, position: resumeTime, slug });
        }
      }
    }
  }
  // Not one of the market's shows known: the query changed, not the market
  if (slugs.length > 0 && known === 0) {
    console.error(`[${LABEL}] the show query knew none of the market’s shows`);
    return readFailure('changed');
  }
  return { ok: true, started };
};

/**
 * `hasWatched`/`timestamp` for a video asked about: false/0 for one never
 * played. Null (a session the receiver doesn't see) or anything missing is
 * a changed receiver.
 */
const StreamHistorySchema = v.object({
  hasWatched: v.boolean(),
  timestamp: v.number(),
});

/** The receiver's own query, aliased; the ids are checked first, then quoted as JSON */
const datesQuery = (ids: ReadonlyArray<string>) =>
  `query WatchDates { ${ids
    .map(
      (id, at) =>
        `i${at}: streamHistory(contentId: ${JSON.stringify(id)}) { hasWatched timestamp }`,
    )
    .join(' ')} }`;

export type DatesRead =
  | Readonly<{ dates: ReadonlyMap<string, number>; ok: true }>
  | Readonly<{ ok: true; outOfTime: true }>
  | ReadFailure;

/**
 * When each of `ids` was last played (epoch ms: the end of the last play).
 * Only played videos are dated; `timestamp` 0 is never played.
 */
export const readDates = async ({
  hasTime,
  ids,
  jar,
  pace,
}: Readonly<{
  hasTime: () => boolean;
  ids: ReadonlyArray<string>;
  jar: CookieJar;
  pace: () => Promise<void>;
}>): Promise<DatesRead> => {
  const dates = new Map<string, number>();
  for (const batch of chunk(
    ids.filter((id) => CONTENT_ID.test(id)),
    DATES_PER_CALL,
  )) {
    if (!hasTime()) {
      return { ok: true, outOfTime: true };
    }
    await pace();
    const read = await postGraph(jar, 'chromecast-receiver', {
      operationName: 'WatchDates',
      query: datesQuery(batch),
      variables: {},
    });
    if (!read.ok) {
      return read;
    }
    for (const [at, id] of batch.entries()) {
      const parsed = v.safeParse(StreamHistorySchema, read.data[`i${at}`]);
      if (!parsed.success) {
        console.error(`[${LABEL}] the date query answered out of shape`);
        return readFailure('changed');
      }
      const { hasWatched, timestamp } = parsed.output;
      if (hasWatched && timestamp > 0) {
        dates.set(id, timestamp);
      }
    }
  }
  return { dates, ok: true };
};
