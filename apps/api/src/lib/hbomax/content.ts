import { chunk } from '@tvseri.es/utils';
import * as v from 'valibot';

import { readFailure } from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

import type { CatalogueShow, ListPage, ListShowsPage } from './catalogue';
import { getHbo, type HboSession, LABEL } from './client';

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

/** A to-many link (`relationships.seasons.data`) on `/content/shows` */
const LinksSchema = v.fallback(
  v.optional(
    v.object({
      data: v.nullish(v.array(v.object({ id: v.string() }))),
    }),
  ),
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

/** Once an instance: `/content/shows` without season links */
let toldShowless = false;

const tellShowless = (what: string) => {
  if (!toldShowless) {
    toldShowless = true;
    console.error(`[${LABEL}] /content/shows links no season: ${what}`);
  }
};

const ShowsListingSchema = v.object({
  data: v.array(
    v.object({
      attributes: v.object({ name: v.optional(v.string(), '') }),
      id: VideoIdSchema,
      relationships: v.optional(v.object({ seasons: LinksSchema })),
    }),
  ),
  meta: v.optional(v.object({ totalPages: v.number() })),
});

/**
 * One page of the market's series or miniseries from `/content/shows`
 * (verified 15 Dec 2026: every `SERIES` and `MINISERIES` row carries both its
 * `attributes.name` and its `relationships.seasons.data` ids, while
 * `/content/seasons` does not exist and answers 404).
 */
export const listShowsPageOf =
  (session: HboSession): ListShowsPage =>
  async (showType, page) => {
    const read = await getContent(session, 'shows', {
      'filter[showType]': showType,
      'page[number]': String(page),
      'page[size]': String(PAGE_SIZE),
    });
    if (!read.ok) {
      return read;
    }
    const parsed = v.safeParse(ShowsListingSchema, read.body);
    if (!parsed.success) {
      tellShowless(shapeOf(read.body));
      return readFailure('changed');
    }
    const { data, meta } = parsed.output;
    if (!meta && data.length > 0) {
      tellShowless(shapeOf(read.body));
      return readFailure('changed');
    }
    const shows: CatalogueShow[] = data.map(
      ({ attributes, id, relationships }) => ({
        id,
        name: attributes.name,
        seasons: (relationships?.seasons?.data ?? []).map((s) => s.id),
      }),
    );
    // Every SERIES/MINISERIES row carries its seasons; a non-empty page with
    // none at all means the listing's shape changed
    if (shows.length > 0 && shows.every((show) => show.seasons.length === 0)) {
      tellShowless(shapeOf(read.body));
      return readFailure('changed');
    }
    return {
      ok: true,
      shows,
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

/** Once an instance: what `/cms/routes/video/watch/:id` sent when it failed to place an uncatalogued episode */
let toldRouteless = false;

const tellRouteless = (what: string) => {
  if (!toldRouteless) {
    toldRouteless = true;
    console.error(
      `[${LABEL}] /cms/routes/video/watch places no episode in a show: ${what}`,
    );
  }
};

const RouteIncludedSchema = v.object({
  included: v.optional(
    v.array(
      v.object({
        attributes: v.optional(v.object({ name: v.optional(v.string()) })),
        id: v.string(),
        relationships: v.fallback(
          v.optional(v.object({ show: LinkSchema })),
          undefined,
        ),
        type: v.string(),
      }),
    ),
    [],
  ),
});

/** The session's or the service's, not the route's: never the routeless alarm */
const isServiceWide = (failure: ReadFailure) =>
  failure.reason === 'signed-out' || failure.reason === 'unavailable';

/**
 * Fallback for an individual played episode not placed by the market's shows
 * listing (e.g. a withdrawn show or a brand-new season since the daily build):
 * `/cms/routes/video/watch/:id?include=default` sends the video with its
 * `show` link and the `show` resource with its `name` in `included`
 * (verified 15 Dec 2026).
 */
const routeShowOf = async (
  session: HboSession,
  videoId: string,
  pace: () => Promise<void>,
): Promise<
  | Readonly<{ ok: true; showId: string | null; showName: string | null }>
  | ReadFailure
> => {
  if (!v.is(VideoIdSchema, videoId)) {
    return { ok: true, showId: null, showName: null };
  }
  await pace();
  const read = await getHbo(
    session,
    `${session.hosts.content}/cms/routes/video/watch/${videoId}?include=default`,
  );
  if (!read.ok) {
    if (!isServiceWide(read)) {
      tellRouteless(`the request failed (${read.reason})`);
    }
    return read;
  }
  const parsed = v.safeParse(RouteIncludedSchema, read.body);
  if (!parsed.success) {
    tellRouteless(shapeOf(read.body));
    return { ok: true, showId: null, showName: null };
  }
  const video = parsed.output.included.find(
    (item) => item.type === 'video' && item.id === videoId,
  );
  const showId = video?.relationships?.show?.data?.id ?? null;
  const showName = showId
    ? (parsed.output.included.find(
        (item) => item.type === 'show' && item.id === showId,
      )?.attributes?.name ?? null)
    : null;
  if (!showId) {
    tellRouteless(shapeOf(read.body));
  }
  return { ok: true, showId, showName };
};

/**
 * Shows' names by id: for played videos whose show id isn't already known from
 * the market's shows listing or `include=show`
 */
const nameShows = async (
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
 * 3 Dec 2026) takes the show the catalogue placed it in (`shownIn`), or falls
 * back to its watch route (`/cms/routes/video/watch/:id`), asked once per
 * season. A busy route fails the read on its season (`busy`), as other
 * readers' title lookups do; one in `readPast` leaves its season's episodes
 * out instead. `answered`: the seasons whose route answered.
 */
export const nameVideos = async (
  session: HboSession,
  ids: ReadonlyArray<string>,
  pace: () => Promise<void>,
  shownIn: ReadonlyMap<string, string> = new Map(),
  knownShowNames: ReadonlyMap<string, string> = new Map(),
  readPast: ReadonlySet<string> = new Set(),
): Promise<
  | Readonly<{
      answered: ReadonlyArray<string>;
      ok: true;
      videos: ReadonlyMap<string, NamedVideo>;
    }>
  | ReadFailure
> => {
  const found: Video[] = [];
  const shows = new Map<string, string>(knownShowNames);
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
  // An episode placed by neither its own link nor the catalogue: ask its watch
  // route once per season (shared by every episode of that season on the page)
  const routed = new Map<string, string>();
  const routedSeasons = new Map<string, string | null>();
  const answered: string[] = [];
  /** Busy run after run and read past: their episodes are left out */
  const pastTitles = new Set<string>();
  const leftOut = new Set<string>();
  for (const video of found) {
    if (
      video.attributes.videoType !== 'EPISODE' ||
      video.relationships?.show?.data?.id ||
      shownIn.has(video.id)
    ) {
      continue;
    }
    const season = video.relationships?.season?.data?.id;
    const title = season ?? video.id;
    if (pastTitles.has(title)) {
      leftOut.add(video.id);
      continue;
    }
    if (season && routedSeasons.has(season)) {
      const showId = routedSeasons.get(season);
      if (showId) {
        routed.set(video.id, showId);
      }
      continue;
    }
    const looked = await routeShowOf(session, video.id, pace);
    if (!looked.ok) {
      if (looked.reason === 'signed-out') {
        return looked;
      }
      if (looked.reason === 'unavailable') {
        if (!readPast.has(title)) {
          return { ...looked, busy: [title] };
        }
        console.warn(
          `[${LABEL}] ${title}'s plays left out: its watch route busy run after run`,
        );
        pastTitles.add(title);
        leftOut.add(video.id);
        continue;
      }
      if (season) {
        routedSeasons.set(season, null);
      }
      continue;
    }
    answered.push(title);
    if (season) {
      routedSeasons.set(season, looked.showId);
    }
    if (looked.showId) {
      routed.set(video.id, looked.showId);
      if (looked.showName) {
        shows.set(looked.showId, looked.showName);
      }
    }
  }
  const showOf = (video: Video) =>
    video.relationships?.show?.data?.id ??
    shownIn.get(video.id) ??
    routed.get(video.id) ??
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
    if (leftOut.has(video.id)) {
      continue;
    }
    const show = showOf(video);
    videos.set(video.id, {
      ...video.attributes,
      showName: show ? (shows.get(show) ?? null) : null,
    });
  }
  return { answered, ok: true, videos };
};
