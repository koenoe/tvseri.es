import { chunk } from '@tvseri.es/utils';
import * as v from 'valibot';

import { readFailure } from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

import type { ListPage } from './catalogue';
import { getHbo, type HboSession } from './client';

/** HBO Max's content API: the catalogue's listing, and naming played videos */

/** The listing's most rows a page */
const PAGE_SIZE = 20;

/** Whole seconds, as the web app sends them */
const isoOf = (at: number) => new Date(at).toISOString().replace('.000Z', 'Z');

/**
 * Ids go into paths and queries as they are (the web app sends brackets and
 * commas unencoded), so anything else is a changed listing
 */
export const VideoIdSchema = v.pipe(v.string(), v.regex(/^[\w-]{1,64}$/));

/** The query as the web app writes it, values known to be URL-safe */
const queryOf = (params: Readonly<Record<string, string>>) =>
  Object.entries(params)
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

const ListingSchema = v.object({
  data: v.array(v.object({ id: VideoIdSchema })),
  meta: v.optional(v.object({ totalPages: v.number() })),
});

/** One page of a date window's episodes or films */
export const listPageOf =
  (session: HboSession): ListPage =>
  async (window, page) => {
    const query = queryOf({
      'filter[firstAvailableDate.gte]': isoOf(window.gte),
      'filter[firstAvailableDate.lt]': isoOf(window.lt),
      'filter[videoType]': window.type,
      'page[number]': String(page),
      'page[size]': String(PAGE_SIZE),
    });
    const read = await getHbo(
      session,
      `${session.hosts.content}/content/videos?${query}`,
    );
    if (!read.ok) {
      return read;
    }
    const parsed = v.safeParse(ListingSchema, read.body);
    if (!parsed.success) {
      return readFailure('changed');
    }
    const { data, meta } = parsed.output;
    // An empty window may come without its count; rows without one can't be paged
    if (!meta && data.length > 0) {
      return readFailure('changed');
    }
    return {
      ids: data.map(({ id }) => id),
      ok: true,
      totalPages: meta?.totalPages ?? 0,
    };
  };

export type NamedVideo = Readonly<{
  episodeNumber: number | null;
  name: string;
  seasonNumber: number | null;
  showName: string | null;
  videoType: string;
}>;

const NamingSchema = v.object({
  data: v.array(
    v.object({
      attributes: v.object({
        episodeNumber: v.optional(v.nullable(v.number()), null),
        name: v.optional(v.string(), ''),
        seasonNumber: v.optional(v.nullable(v.number()), null),
        videoType: v.string(),
      }),
      id: v.string(),
      relationships: v.optional(
        v.object({
          show: v.optional(
            v.object({ data: v.nullish(v.object({ id: v.string() })) }),
          ),
        }),
      ),
    }),
  ),
  included: v.optional(
    v.array(
      v.object({
        attributes: v.optional(v.object({ name: v.optional(v.string()) })),
        id: v.string(),
        type: v.string(),
      }),
    ),
    [],
  ),
});

/** Videos named a request: the most `filter[id]` takes in one page */
const NAMED_AT_ONCE = 20;

/** Played videos by id, each with its show's name; an id the catalogue lost is absent */
export const nameVideos = async (
  session: HboSession,
  ids: ReadonlyArray<string>,
  pace: () => Promise<void>,
): Promise<
  Readonly<{ ok: true; videos: ReadonlyMap<string, NamedVideo> }> | ReadFailure
> => {
  const videos = new Map<string, NamedVideo>();
  for (const batch of chunk([...ids], NAMED_AT_ONCE)) {
    await pace();
    const query = queryOf({
      'filter[id]': batch.join(','),
      include: 'show',
      'page[size]': String(NAMED_AT_ONCE),
    });
    const read = await getHbo(
      session,
      `${session.hosts.content}/content/videos?${query}`,
    );
    if (!read.ok) {
      return read;
    }
    const parsed = v.safeParse(NamingSchema, read.body);
    if (!parsed.success) {
      return readFailure('changed');
    }
    const shows = new Map(
      parsed.output.included
        .filter(({ type }) => type === 'show')
        .map(({ attributes, id }) => [id, attributes?.name ?? null]),
    );
    for (const { attributes, id, relationships } of parsed.output.data) {
      const showId = relationships?.show?.data?.id;
      videos.set(id, {
        ...attributes,
        showName: showId ? (shows.get(showId) ?? null) : null,
      });
    }
  }
  return { ok: true, videos };
};
