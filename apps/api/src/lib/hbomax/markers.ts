import { chunk } from '@tvseri.es/utils';
import * as v from 'valibot';

import type { ReadFailure } from '@/lib/connections/reader';

import { getHbo, type HboSession } from './client';
import type { Marker } from './plays';

/**
 * The markers service: a playhead per played video, asked by id. It answers
 * one id with an object, several with an array, none played with 204, and
 * silently ignores every id past the 150th, still answering 200. 100 a call
 * keeps clear of that.
 *
 * No answer here tells a member with no plays from a read that can't see
 * them: another market's host and an anonymous bearer both answer 204 or
 * `[]` for ids played elsewhere (verified), and there is no list call to
 * compare with. So the guards sit where those come from: the host is built
 * from the bootstrap's routing, never hard-coded, and `/users/me` refuses an
 * anonymous bearer before any markers are asked.
 */
const IDS_PER_CALL = 100;

const MarkerSchema = v.object({
  created: v.pipe(v.string(), v.isoTimestamp()),
  id: v.pipe(v.string(), v.regex(/^urn:hbo:[a-z]+:[\w-]+$/)),
  position: v.pipe(v.number(), v.minValue(0)),
  runtime: v.pipe(v.number(), v.minValue(0)),
});

const markersOf = (
  body: unknown,
  asked: ReadonlySet<string>,
): Readonly<{ invalid: number; markers: Marker[] }> => {
  const answers = body === undefined ? [] : Array.isArray(body) ? body : [body];
  const markers: Marker[] = [];
  let invalid = 0;
  for (const answer of answers) {
    const parsed = v.safeParse(MarkerSchema, answer);
    // The urn ends in the video's id; one not asked about can't be placed
    const videoId = parsed.success ? parsed.output.id.split(':').at(-1) : '';
    if (!parsed.success || !videoId || !asked.has(videoId)) {
      invalid += 1;
      continue;
    }
    const { created, id, position, runtime } = parsed.output;
    markers.push({
      created: Date.parse(created),
      key: id,
      position,
      runtime,
      videoId,
    });
  }
  return { invalid, markers };
};

export type MarkersRead =
  | Readonly<{ invalid: number; markers: ReadonlyArray<Marker>; ok: true }>
  /** Out of time part way: the next step asks again from the start */
  | Readonly<{ ok: true; outOfTime: true }>
  | ReadFailure;

/** Every played video among `ids` */
export const readMarkers = async (
  session: HboSession,
  ids: ReadonlyArray<string>,
  pace: () => Promise<void>,
  hasTime: () => boolean,
): Promise<MarkersRead> => {
  const markers: Marker[] = [];
  let invalid = 0;
  for (const batch of chunk([...ids], IDS_PER_CALL)) {
    if (!hasTime()) {
      return { ok: true, outOfTime: true };
    }
    await pace();
    const read = await getHbo(
      session,
      `${session.hosts.markers}/markers/any/markers/v1/markers/${batch.join(',')}`,
    );
    if (!read.ok) {
      return read;
    }
    const found = markersOf(read.body, new Set(batch));
    markers.push(...found.markers);
    invalid += found.invalid;
  }
  return { invalid, markers, ok: true };
};
