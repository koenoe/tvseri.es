import { chunk } from '@tvseri.es/utils';
import * as v from 'valibot';

import { readFailure } from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

import type { ListPage, Lookup } from './catalogue';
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

/**
 * A to-one link. Read leniently: the season's link is known only by its key,
 * so any other shape reads as no link (the night falls back to every title)
 * rather than failing the listing, and with it the run
 */
const LinkSchema = v.fallback(
  v.optional(v.object({ data: v.nullish(v.object({ id: v.string() })) })),
  undefined,
);

/**
 * A video's show and season, as JSON:API links them. The research (30 Nov
 * 2026) saw the show on every listed episode; since 3 Dec the listing's
 * episodes link only their season (the production log's row keys)
 */
const VideoLinksSchema = v.optional(
  v.object({ season: LinkSchema, show: LinkSchema }),
);

type VideoLinks = v.InferOutput<typeof VideoLinksSchema>;

/** Resources sent along (`include=show`): a show with its name */
const IncludedSchema = v.optional(
  v.array(
    v.object({
      attributes: v.optional(v.object({ name: v.optional(v.string()) })),
      id: v.string(),
      type: v.string(),
    }),
  ),
  [],
);

const keysOf = (value: unknown) =>
  value && typeof value === 'object' ? Object.keys(value).join(',') : 'none';

const relationshipsOf = (row: object) =>
  'relationships' in row ? row.relationships : null;

/**
 * An answer by its keys only (no ids, titles or values): its first row's,
 * and each type it sends along with that type's links. What the log shows
 * when the episodes come without their show
 */
export const shapeOf = (body: unknown): string => {
  const isBody = body && typeof body === 'object';
  const rows = isBody && 'data' in body ? body.data : null;
  const first = Array.isArray(rows) ? rows[0] : null;
  if (!first || typeof first !== 'object') {
    return 'no rows';
  }
  const included = isBody && 'included' in body ? body.included : null;
  const types = new Map<string, unknown>();
  for (const row of Array.isArray(included) ? included : []) {
    const type =
      row && typeof row === 'object' && 'type' in row ? String(row.type) : '?';
    if (!types.has(type)) {
      types.set(type, relationshipsOf(row));
    }
  }
  const sent =
    types.size > 0
      ? [...types]
          .map(([type, links]) => `${type} (relationships ${keysOf(links)})`)
          .join(', ')
      : 'none';
  return `row keys ${keysOf(first)}; relationships ${keysOf(relationshipsOf(first))}; included ${sent}`;
};

/**
 * Once an instance: the catalogue's show links (or season links) are what
 * a night's candidates and the watchlist's shows hang on, so a page of
 * episodes with neither is logged with its shape to see what HBO Max sends
 * instead
 */
let toldUnlinked = false;

const ListingSchema = v.object({
  data: v.array(
    v.object({ id: VideoIdSchema, relationships: VideoLinksSchema }),
  ),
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
      data.every(
        ({ relationships }) =>
          !relationships?.show?.data?.id && !relationships?.season?.data?.id,
      )
    ) {
      toldUnlinked = true;
      console.error(
        `[${LABEL}] a page of episodes links no show or season: ${shapeOf(read.body)}`,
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
        const season = relationships?.season?.data?.id;
        return show ? { id, show } : season ? { id, season } : { id };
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
      relationships: VideoLinksSchema,
    }),
  ),
  included: IncludedSchema,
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

/** Once an instance, as `toldUnlinked` */
let toldUnplaced = false;

/** Once an instance, as `toldUnlinked`: what `/content/seasons` sent instead */
let toldSeasonless = false;

const tellSeasonless = (what: string) => {
  if (!toldSeasonless) {
    toldSeasonless = true;
    console.error(
      `[${LABEL}] /content/seasons places no season in a show: ${what}`,
    );
  }
};

/** A season and its show's link, in the answer's rows or sent along */
const SeasonRowSchema = v.object({
  id: v.string(),
  relationships: v.fallback(
    v.optional(v.object({ show: LinkSchema })),
    undefined,
  ),
  type: v.optional(v.string()),
});

const SeasonsSchema = v.object({
  data: v.array(SeasonRowSchema),
  included: v.fallback(v.optional(v.array(SeasonRowSchema), []), []),
});

/**
 * Seasons' shows, season id to show id, asked of `/content/seasons` by id,
 * 20 a request. The episodes link only their season since 3 Dec 2026 and
 * `include=season` sends none along (production, 3-4 Dec: route, image,
 * contentRating and contentDescriptor only). That a season answers by id
 * there, linking its `show` as JSON:API does, is inferred: never seen
 * answering. So a season answer that places none, or a failed one, is
 * logged once an instance by its keys and fails as it came (`changed` for
 * another shape), for the night to ask about every title. A season id that
 * isn't URL-safe is never asked.
 */
const showsOfSeasons = async (
  session: HboSession,
  seasonIds: ReadonlyArray<string>,
  pace: () => Promise<void>,
): Promise<
  Readonly<{ found: ReadonlyMap<string, string>; ok: true }> | ReadFailure
> => {
  const shows = new Map<string, string>();
  const asked = [...new Set(seasonIds)].filter((id) => v.is(VideoIdSchema, id));
  for (const batch of chunk(asked, NAMED_AT_ONCE)) {
    await pace();
    const read = await getContent(session, 'seasons', {
      'filter[id]': batch.join(','),
      'page[size]': String(NAMED_AT_ONCE),
    });
    if (!read.ok) {
      // A session's end says nothing about the seasons
      if (read.reason !== 'signed-out') {
        tellSeasonless(`the request failed (${read.reason})`);
      }
      return read;
    }
    const parsed = v.safeParse(SeasonsSchema, read.body);
    if (!parsed.success) {
      tellSeasonless(shapeOf(read.body));
      return readFailure('changed');
    }
    const { data, included } = parsed.output;
    const sentAlong = included.filter(({ type }) => type === 'season');
    for (const { id, relationships } of [...data, ...sentAlong]) {
      const show = relationships?.show?.data?.id;
      if (show) {
        shows.set(id, show);
      }
    }
    // None of the asked placed (no rows, other seasons, no show links):
    // every batch would answer the same, so one request, not the market's
    // seasons over
    if (!batch.some((id) => shows.has(id))) {
      tellSeasonless(shapeOf(read.body));
      return readFailure('changed');
    }
  }
  return { found: shows, ok: true };
};

/** A video's show: its own link, or its season's */
const showOfLinks = (
  links: VideoLinks,
  seasonShows: ReadonlyMap<string, string>,
): string | undefined => {
  const season = links?.season?.data?.id;
  return (
    links?.show?.data?.id ?? (season ? seasonShows.get(season) : undefined)
  );
};

/** The seasons of the videos that link no show of their own */
const seasonsOf = (links: ReadonlyArray<VideoLinks>): ReadonlyArray<string> =>
  links.flatMap((link) => {
    const season = link?.season?.data?.id;
    return season && !link?.show?.data?.id ? [season] : [];
  });

/**
 * Episodes' shows, by episode id, asked of one episode a season: by id, as
 * naming asks (`/content/videos` by id is seen answering). An episode that
 * still links its show is placed by that; else its season is asked of
 * `/content/seasons` (`showsOfSeasons`).
 */
export const placeSeasons = async (
  session: HboSession,
  episodeIds: ReadonlyArray<string>,
  pace: () => Promise<void>,
): Promise<Awaited<ReturnType<Lookup>>> => {
  await pace();
  const read = await getContent(session, 'videos', {
    'filter[id]': episodeIds.join(','),
    'page[size]': String(NAMED_AT_ONCE),
  });
  if (!read.ok) {
    return read;
  }
  const parsed = v.safeParse(
    v.object({
      data: v.array(
        v.object({ id: v.string(), relationships: VideoLinksSchema }),
      ),
    }),
    read.body,
  );
  if (!parsed.success) {
    return readFailure('changed');
  }
  const { data } = parsed.output;
  const seasons = await showsOfSeasons(
    session,
    seasonsOf(data.map(({ relationships }) => relationships)),
    pace,
  );
  if (!seasons.ok) {
    return seasons;
  }
  const found = new Map<string, string>();
  for (const { id, relationships } of data) {
    const show = showOfLinks(relationships, seasons.found);
    if (show) {
      found.set(id, show);
    }
  }
  if (data.length > 0 && found.size === 0) {
    if (!toldUnplaced) {
      toldUnplaced = true;
      console.error(
        `[${LABEL}] episodes asked by id place no season in a show: ${shapeOf(read.body)}`,
      );
    }
    // Every batch would answer the same: one request, not the market's
    // seasons over, before the night falls back to every title
    return readFailure('changed');
  }
  return { found, ok: true };
};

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
  Readonly<{ found: Map<string, string>; ok: true }> | ReadFailure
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
  return { found: names, ok: true };
};

type Video = v.InferOutput<typeof NamingSchema>['data'][number];

/**
 * Played videos by id, each with its show's name; an id the catalogue lost
 * is absent. A video whose answer links no show (the listing's way since
 * 3 Dec 2026) takes the show the catalogue placed it in, `shownIn`
 */
export const nameVideos = async (
  session: HboSession,
  ids: ReadonlyArray<string>,
  pace: () => Promise<void>,
  shownIn: ReadonlyMap<string, string> = new Map(),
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
  // A video placed by neither its own link nor the catalogue: its season's
  const seasons = await showsOfSeasons(
    session,
    seasonsOf(
      found
        .filter(({ id }) => !shownIn.has(id))
        .map(({ relationships }) => relationships),
    ),
    pace,
  );
  // Only the session's end fails the naming: those videos stay showless, as
  // before the seasons were asked (logged once by `showsOfSeasons`)
  if (!seasons.ok && seasons.reason === 'signed-out') {
    return seasons;
  }
  const seasonShows = seasons.ok ? seasons.found : new Map<string, string>();
  const showOf = (video: Video) =>
    showOfLinks(video.relationships, seasonShows) ??
    shownIn.get(video.id) ??
    null;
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
    for (const [id, name] of looked.found) {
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
