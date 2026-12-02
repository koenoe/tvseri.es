import { chunk } from '@tvseri.es/utils';
import * as v from 'valibot';

import { readFailure } from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

import type { ListPage } from './catalogue';
import { getHbo, type HboSession, LABEL } from './client';

/** HBO Max's content API: the catalogue's listing, and naming played videos */

/** The listing's most rows a page */
const PAGE_SIZE = 20;

/** Whole seconds, as the web app sends them */
const isoOf = (at: number) => new Date(at).toISOString().replace('.000Z', 'Z');

/**
 * Ids go into paths and queries as they are (the web app sends brackets and
 * commas unencoded), so anything else is a changed listing
 */
const VideoIdSchema = v.pipe(v.string(), v.regex(/^[\w-]{1,64}$/));

/** The query as the web app writes it, values known to be URL-safe */
const queryOf = (params: Readonly<Record<string, string>>) =>
  Object.entries(params)
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

const getContent = async (
  session: HboSession,
  path: string,
  params: Readonly<Record<string, string>>,
): Promise<Readonly<{ body: unknown; ok: true }> | ReadFailure> =>
  getHbo(
    session,
    `${session.hosts.content}/content/${path}?${queryOf(params)}`,
  );

/** A video's show, as JSON:API links it (the research saw it on every listed episode) */
const ShowLinkSchema = v.optional(
  v.object({
    show: v.optional(
      v.object({ data: v.nullish(v.object({ id: v.string() })) }),
    ),
  }),
);

const keysOf = (value: unknown) =>
  value && typeof value === 'object' ? Object.keys(value).join(',') : 'none';

/**
 * A listing's first row by its keys only (no ids, titles or values): what
 * the log shows when the episodes come without their show
 */
export const shapeOf = (body: unknown): string => {
  const rows =
    body && typeof body === 'object' && 'data' in body ? body.data : null;
  const first = Array.isArray(rows) ? rows[0] : null;
  if (!first || typeof first !== 'object') {
    return 'no rows';
  }
  const links = 'relationships' in first ? first.relationships : null;
  return `row keys ${keysOf(first)}; relationships ${keysOf(links)}`;
};

/**
 * Once an instance: the catalogue's show links are what a night's
 * candidates and the watchlist's shows hang on, and the research saw them on
 * every listed episode, so a page of episodes with none is logged with its
 * shape to see what HBO Max sends instead
 */
let toldUnlinked = false;

const ListingSchema = v.object({
  data: v.array(v.object({ id: VideoIdSchema, relationships: ShowLinkSchema })),
  meta: v.optional(v.object({ totalPages: v.number() })),
});

/** One page of a date window's episodes or films */
export const listPageOf =
  (session: HboSession): ListPage =>
  async (window, page) => {
    const read = await getContent(session, 'videos', {
      'filter[firstAvailableDate.gte]': isoOf(window.gte),
      'filter[firstAvailableDate.lt]': isoOf(window.lt),
      'filter[videoType]': window.type,
      'page[number]': String(page),
      'page[size]': String(PAGE_SIZE),
    });
    if (!read.ok) {
      return read;
    }
    const parsed = v.safeParse(ListingSchema, read.body);
    if (!parsed.success) {
      return readFailure('changed');
    }
    const { data, meta } = parsed.output;
    if (
      !toldUnlinked &&
      window.type === 'EPISODE' &&
      data.length > 0 &&
      data.every(({ relationships }) => !relationships?.show?.data?.id)
    ) {
      toldUnlinked = true;
      console.error(
        `[${LABEL}] a page of episodes links no show: ${shapeOf(read.body)}`,
      );
    }
    // An empty window may come without its count; rows without one can't be paged
    if (!meta && data.length > 0) {
      return readFailure('changed');
    }
    return {
      ok: true,
      totalPages: meta?.totalPages ?? 0,
      videos: data.map(({ id, relationships }) => {
        const show = relationships?.show?.data?.id;
        return show ? { id, show } : { id };
      }),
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
      relationships: ShowLinkSchema,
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

const ShowsSchema = v.object({
  data: v.array(
    v.object({
      attributes: v.object({ name: v.optional(v.string()) }),
      id: v.string(),
    }),
  ),
});

/** Ids a request: the most `filter[id]` takes in one page */
const NAMED_AT_ONCE = 20;

/**
 * Shows' names by id: for the videos that didn't bring them along
 * (`include=show` is the research's word, not seen answering;
 * `/content/shows` by id is), and for the market's show list
 */
export const nameShows = async (
  session: HboSession,
  ids: ReadonlyArray<string>,
  pace: () => Promise<void>,
): Promise<
  Readonly<{ names: Map<string, string>; ok: true }> | ReadFailure
> => {
  const names = new Map<string, string>();
  for (const batch of chunk([...ids], NAMED_AT_ONCE)) {
    await pace();
    const read = await getContent(session, 'shows', {
      'filter[id]': batch.join(','),
      'page[size]': String(NAMED_AT_ONCE),
    });
    if (!read.ok) {
      return read;
    }
    const parsed = v.safeParse(ShowsSchema, read.body);
    if (!parsed.success) {
      // where the shows' answer differs, by path: no names or ids
      const [issue] = parsed.issues;
      console.error(
        `[${LABEL}] /content/shows in another shape at ${v.getDotPath(issue) ?? 'the top'}: expected ${issue.expected}, ${shapeOf(read.body)}`,
      );
      return readFailure('changed');
    }
    for (const { attributes, id } of parsed.output.data) {
      if (attributes.name) {
        names.set(id, attributes.name);
      }
    }
  }
  return { names, ok: true };
};

type Video = v.InferOutput<typeof NamingSchema>['data'][number];

/** Played videos by id, each with its show's name; an id the catalogue lost is absent */
export const nameVideos = async (
  session: HboSession,
  ids: ReadonlyArray<string>,
  pace: () => Promise<void>,
): Promise<
  Readonly<{ ok: true; videos: ReadonlyMap<string, NamedVideo> }> | ReadFailure
> => {
  const found: Video[] = [];
  const shows = new Map<string, string>();
  for (const batch of chunk([...ids], NAMED_AT_ONCE)) {
    await pace();
    const read = await getContent(session, 'videos', {
      'filter[id]': batch.join(','),
      include: 'show',
      'page[size]': String(NAMED_AT_ONCE),
    });
    if (!read.ok) {
      return read;
    }
    const parsed = v.safeParse(NamingSchema, read.body);
    if (!parsed.success) {
      return readFailure('changed');
    }
    found.push(...parsed.output.data);
    for (const { attributes, id, type } of parsed.output.included) {
      if (type === 'show' && attributes?.name) {
        shows.set(id, attributes.name);
      }
    }
  }
  const showOf = (video: Video) => video.relationships?.show?.data?.id ?? null;
  const unnamed = [
    ...new Set(
      found.flatMap((video) => {
        const show = showOf(video);
        return show && !shows.has(show) ? [show] : [];
      }),
    ),
  ];
  if (unnamed.length > 0) {
    const looked = await nameShows(session, unnamed, pace);
    if (!looked.ok) {
      return looked;
    }
    for (const [id, name] of looked.names) {
      shows.set(id, name);
    }
  }
  const videos = new Map<string, NamedVideo>();
  for (const video of found) {
    const show = showOf(video);
    videos.set(video.id, {
      ...video.attributes,
      showName: show ? (shows.get(show) ?? null) : null,
    });
  }
  return { ok: true, videos };
};
