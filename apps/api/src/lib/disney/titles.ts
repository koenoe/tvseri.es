import { createHash } from 'node:crypto';

/**
 * What Disney+'s explore pages say about their titles. The pages nest tiles
 * at any depth (shelves, sets, seasons), so tiles are found by their shape
 * (a `personalization.pid`), not by where they sit.
 */

/** One title of the catalogue, as stored */
export type DisneyTitle = Readonly<{
  /** Episodes only */
  episode?: number;
  /** The review list's key: the tile's own id */
  key: string;
  /** What `userState` is asked with: sent as given, never built */
  pid: string;
  /** Seconds */
  runtime?: number;
  /** Episodes only, from 1 */
  season?: number;
  /** The series' name: only a series page says it for sure */
  series?: string;
  /** The series' entity id, from an episode's playback action */
  seriesId?: string;
  /** An episode's own title; a film's title */
  title: string;
}>;

type Json = Readonly<Record<string, unknown>>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Every object in `json` that `pick` keeps, depth first */
const objectsIn = (json: unknown, pick: (object: Json) => boolean): Json[] => {
  const found: Json[] = [];
  const walk = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(walk);
    } else if (isObject(value)) {
      if (pick(value)) {
        found.push(value);
      }
      Object.values(value).forEach(walk);
    }
  };
  walk(json);
  return found;
};

const stringOf = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;

/** Season and episode numbers come as "3" or 3 */
const numberOf = (value: unknown): number | undefined => {
  const number =
    typeof value === 'number' ? value : Number(stringOf(value) ?? Number.NaN);
  return Number.isInteger(number) && number >= 0 ? number : undefined;
};

const pidOf = (tile: Json): string | undefined =>
  isObject(tile.personalization)
    ? stringOf(tile.personalization.pid)
    : undefined;

const visualsOf = (tile: Json): Json =>
  isObject(tile.visuals) ? tile.visuals : {};

/** Ids as the review list keeps them; a stranger id is keyed by its pid */
const KEY = /^[\w-]{1,64}$/;
export const keyOf = (id: string | undefined, pid: string): string =>
  id && KEY.test(id)
    ? id
    : `p-${createHash('sha256').update(pid).digest('base64url').slice(0, 40)}`;

/** The series an episode's playback action names */
const seriesIdOf = (tile: Json): string | undefined => {
  const [feed] = objectsIn(tile.actions, (object) =>
    isObject(object.partnerFeed),
  );
  return feed && isObject(feed.partnerFeed)
    ? stringOf(feed.partnerFeed.evaSeriesEntityId)
    : undefined;
};

const titleOf = (
  tile: Json,
  series: Readonly<{ id: string; name: string }> | null,
): DisneyTitle | null => {
  const pid = pidOf(tile);
  const visuals = visualsOf(tile);
  if (!pid) {
    return null;
  }
  const season = numberOf(visuals.seasonNumber);
  const durationMs = numberOf(visuals.durationMs);
  const runtime =
    durationMs && durationMs > 0 ? Math.round(durationMs / 1000) : undefined;
  // Season 0 marks a film or a one-off, not an episode
  if (season && season > 0) {
    const title =
      stringOf(visuals.episodeTitle) ?? stringOf(visuals.title) ?? '';
    const seriesId = series?.id ?? seriesIdOf(tile);
    return {
      episode: numberOf(visuals.episodeNumber),
      key: keyOf(stringOf(tile.id), pid),
      pid,
      ...(runtime && { runtime }),
      season,
      ...(series && { series: series.name }),
      ...(seriesId && { seriesId }),
      title,
    };
  }
  const title = stringOf(visuals.title);
  return title
    ? {
        key: keyOf(stringOf(tile.id), pid),
        pid,
        ...(runtime && { runtime }),
        title,
      }
    : null;
};

/**
 * Every title on a page. On a series page, only its episodes, which it
 * names: the page itself carries the series' own pid, never dated.
 */
export const titlesOn = (
  body: unknown,
  series: Readonly<{ id: string; name: string }> | null = null,
): DisneyTitle[] =>
  objectsIn(body, (object) => pidOf(object) !== undefined).flatMap((tile) => {
    const title = titleOf(tile, series);
    return title && (!series || title.season !== undefined) ? [title] : [];
  });

/** A page's own title: a series page's is the series' name */
export const pageTitleOf = (body: unknown): string | undefined => {
  if (!isObject(body) || !isObject(body.data) || !isObject(body.data.page)) {
    return undefined;
  }
  return stringOf(visualsOf(body.data.page).title);
};

export const isPage = (body: unknown): boolean =>
  isObject(body) && isObject(body.data) && isObject(body.data.page);

export const isSeason = (body: unknown): boolean =>
  isObject(body) && isObject(body.data) && isObject(body.data.season);

/** The navigation's pages, and which is the Series page (null: none) */
export const navigationOf = (
  body: unknown,
): Readonly<{ pages: ReadonlyArray<string>; seriesPage: string | null }> => {
  const entries = objectsIn(body, (object) =>
    (stringOf(object.pageId) ?? '').startsWith('page-'),
  );
  const pages = [
    ...new Set(entries.map((entry) => stringOf(entry.pageId) as string)),
  ];
  const series = entries.find((entry) =>
    [stringOf(visualsOf(entry).displayText), stringOf(entry.deeplinkId)].some(
      (name) => name?.toLowerCase() === 'series',
    ),
  );
  return {
    pages,
    seriesPage: series ? (stringOf(series.pageId) ?? null) : null,
  };
};

/**
 * Collections and hubs a page links to. A title's own page (style
 * `details…`) isn't one: series are opened from the Series page.
 */
export const linksOn = (body: unknown): string[] => [
  ...new Set(
    objectsIn(
      body,
      (object) =>
        (stringOf(object.pageId) ?? '').startsWith('entity-') &&
        isObject(object.pageStyle) &&
        !(stringOf(object.pageStyle.name) ?? '').startsWith('detail'),
    ).map((object) => stringOf(object.pageId) as string),
  ),
];

/** The series the Series page lists: its tiles that aren't episodes */
export const seriesOn = (
  body: unknown,
): ReadonlyArray<Readonly<{ id: string; name: string }>> => {
  const seen = new Set<string>();
  return objectsIn(body, (object) => pidOf(object) !== undefined).flatMap(
    (tile) => {
      const id = stringOf(tile.id);
      const name = stringOf(visualsOf(tile).title);
      const season = numberOf(visualsOf(tile).seasonNumber);
      if (!id || !name || (season && season > 0) || seen.has(id)) {
        return [];
      }
      seen.add(id);
      return [{ id, name }];
    },
  );
};

/** Seasons a series page sent without their episodes */
export const emptySeasonsOn = (body: unknown): string[] =>
  objectsIn(
    body,
    (object) => object.type === 'episodes' && Array.isArray(object.seasons),
  ).flatMap((container) =>
    (container.seasons as unknown[]).flatMap((season) =>
      isObject(season) &&
      (!Array.isArray(season.items) || season.items.length === 0) &&
      stringOf(season.id)
        ? [stringOf(season.id) as string]
        : [],
    ),
  );
