import * as v from 'valibot';

import { getJson, readFailure } from '@/lib/connections/http';
import { renewedCookie } from '@/lib/connections/jar';
import type { ReadFailure } from '@/lib/connections/reader';

import type { Bootstrap } from './bootstrap';

export const LABEL = 'APPLE TV SYNC';

/**
 * Apple's TV API (UTS), read straight from its host as the web app's own
 * route table names it: no cookies, only the public developer token and the
 * member's `media-user-token` as headers. Signed out (a bad or missing
 * token), the shelf and a show's episodes answer 200 as if nothing was ever
 * watched; only the settings (401) and the flags (400) refuse. So a run
 * checks the settings before it trusts any history. A `media-user-token`
 * cookie on any answer renews the token for the calls after it, still sent
 * as the header.
 */

const UTS = 'https://uts-api.itunes.apple.com/uts/v3';

export const TOKEN_COOKIE = 'media-user-token';

/** The Recently Watched row of the apps' Watch Now: finished plays, newest first */
const PLAY_HISTORY = 'uts.col.PlayHistory';

/** More ids than this make a URL Apple's edge refuses (206 failed, 150 worked) */
export const FLAGS_PER_CALL = 100;

/** A show's episodes per call (`<offset>:<count>`) */
const EPISODES_PER_CALL = 100;
/** 1,000 episodes: no show Apple TV+ carries comes near */
const MAX_EPISODE_CALLS = 10;

export type Uts = {
  readonly bootstrap: Bootstrap;
  /** The member's `media-user-token`: renewed when an answer sets a new one */
  token: string;
};

/** A redirect is never part of these routes */
const noRedirect = () => readFailure('changed');

const call = (
  uts: Uts,
  path: string,
  query: Readonly<Record<string, string>> = {},
  params: 'default' | 'withoutUtsk' = 'default',
  /** Only the settings' 401 is Apple's word on the token */
  signedOutOn: ReadonlyArray<number> = [],
) => {
  const { bootstrap, token } = uts;
  const search = new URLSearchParams({
    ...bootstrap.params[params],
    ...query,
  });
  return getJson(
    `${UTS}${path}?${search}`,
    {
      authorization: `Bearer ${bootstrap.developerToken}`,
      'media-user-token': token,
      // What the web app's own requests carry
      origin: 'https://tv.apple.com',
      referer: 'https://tv.apple.com/',
    },
    {
      label: LABEL,
      // Not checked as the member's own, unlike HBO Max's: the token is no
      // JWT, and only answers to the member's own requests set it
      onSetCookie: (lines) => {
        uts.token = renewedCookie(lines, TOKEN_COOKIE) ?? uts.token;
      },
      redirect: noRedirect,
      signedOutOn,
    },
  );
};

/** Apple's word on the token: 401 is signed out */
export const checkSignedIn = async (
  uts: Uts,
): Promise<Readonly<{ ok: true }> | ReadFailure> => {
  const read = await call(uts, '/user/settings', {}, 'withoutUtsk', [401]);
  return read.ok ? { ok: true } : read;
};

export const PlayEventSchema = v.object({
  bundleId: v.optional(v.string()),
  channelId: v.optional(v.string()),
  isDone: v.boolean(),
  // Epoch ms; a whole number, as the page cursor carries it
  occurredAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
});
export type PlayEvent = Readonly<v.InferOutput<typeof PlayEventSchema>>;

const ShelfEpisodeSchema = v.object({
  episodeNumber: v.optional(v.nullable(v.number()), null),
  id: v.pipe(v.string(), v.minLength(1)),
  seasonNumber: v.optional(v.nullable(v.number()), null),
  showId: v.pipe(v.string(), v.minLength(1)),
  showTitle: v.string(),
  title: v.optional(v.string(), ''),
  type: v.literal('Episode'),
});

const ShelfFilmSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1)),
  title: v.string(),
  type: v.literal('Movie'),
});

const ShelfItemSchema = v.variant('type', [
  ShelfEpisodeSchema,
  ShelfFilmSchema,
]);
export type ShelfItem = Readonly<v.InferOutput<typeof ShelfItemSchema>>;

const ShelfSchema = v.object({
  data: v.object({
    shelf: v.object({
      // Past the end, and signed out: no items at all
      items: v.optional(v.array(v.unknown())),
      nextToken: v.optional(
        v.nullable(v.union([v.string(), v.pipe(v.number(), v.toString())])),
        null,
      ),
    }),
  }),
});

export type ShelfPage = Readonly<{
  /** Items not in Apple's documented shape: left out, counted */
  invalid: number;
  /** Null past the shelf's end */
  items: ReadonlyArray<ShelfItem> | null;
  nextToken: string | null;
}>;

/** One page of the shelf: Apple's own `nextToken` (a slot offset) reads on */
export const readShelf = async (
  uts: Uts,
  nextToken: string | null,
): Promise<(ShelfPage & Readonly<{ ok: true }>) | ReadFailure> => {
  const read = await call(
    uts,
    `/shelves/${PLAY_HISTORY}`,
    nextToken === null ? {} : { nextToken },
  );
  if (!read.ok) {
    return read;
  }
  const parsed = v.safeParse(ShelfSchema, read.body);
  if (!parsed.success) {
    return readFailure('changed');
  }
  const { items, nextToken: next } = parsed.output.data.shelf;
  if (!items) {
    return { invalid: 0, items: null, nextToken: null, ok: true };
  }
  const valid = items.flatMap((item) => {
    const one = v.safeParse(ShelfItemSchema, item);
    return one.success ? [one.output] : [];
  });
  return {
    invalid: items.length - valid.length,
    items: valid,
    nextToken: next,
    ok: true,
  };
};

const FlagsSchema = v.object({
  // The bulk route's body isn't recorded beyond its key: the single route's
  // `isWatched` must be there, so another shape reads as changed, not as
  // nothing watched
  isWatched: v.boolean(),
  lastPlayEvent: v.optional(v.nullable(PlayEventSchema), null),
});
export type Flags = Readonly<v.InferOutput<typeof FlagsSchema>>;

const FlagsAnswerSchema = v.object({
  data: v.object({
    contentsPersonalizedFlags: v.record(v.string(), v.unknown()),
  }),
});

/**
 * Whether each item is watched and its last play event: the only date a
 * shelf item (and a film) has. Ids Apple leaves out, or answers outside the
 * shape, are missing from the map.
 */
export const readFlags = async (
  uts: Uts,
  ids: ReadonlyArray<string>,
): Promise<
  Readonly<{ flags: ReadonlyMap<string, Flags>; ok: true }> | ReadFailure
> => {
  const read = await call(uts, '/contents/personalized-flags', {
    ids: ids.join(','),
  });
  if (!read.ok) {
    return read;
  }
  const parsed = v.safeParse(FlagsAnswerSchema, read.body);
  if (!parsed.success) {
    return readFailure('changed');
  }
  const flags = new Map<string, Flags>();
  for (const [id, value] of Object.entries(
    parsed.output.data.contentsPersonalizedFlags,
  )) {
    const one = v.safeParse(FlagsSchema, value);
    if (one.success) {
      flags.set(id, one.output);
    }
  }
  return { flags, ok: true };
};

const EpisodeSchema = v.object({
  episodeNumber: v.optional(v.nullable(v.number()), null),
  id: v.pipe(v.string(), v.minLength(1)),
  seasonNumber: v.optional(v.nullable(v.number()), null),
  showTitle: v.string(),
  title: v.optional(v.string(), ''),
});

const EpisodesSchema = v.object({
  data: v.object({
    episodes: v.array(v.unknown()),
    episodesContentPersonalizedInfo: v.optional(
      v.record(
        v.string(),
        v.object({ isWatched: v.optional(v.boolean(), false) }),
      ),
      {},
    ),
    episodesPlayables: v.record(
      v.string(),
      v.array(v.object({ playableId: v.string() })),
    ),
    playables: v.record(
      v.string(),
      v.object({ playEvent: v.optional(v.unknown()) }),
    ),
    totalEpisodeCount: v.optional(v.number()),
  }),
});

export type ShowEpisode = Readonly<
  v.InferOutput<typeof EpisodeSchema> & {
    isWatched: boolean;
    /** Every play event its playables carry, one per app it was played in */
    playEvents: ReadonlyArray<PlayEvent>;
  }
>;

/** Every episode of a show with its play events, in parts of 100 */
export const readShowEpisodes = async (
  uts: Uts,
  showId: string,
  pace: () => Promise<void>,
): Promise<
  Readonly<{ episodes: ReadonlyArray<ShowEpisode>; ok: true }> | ReadFailure
> => {
  const episodes: ShowEpisode[] = [];
  for (let part = 0; part < MAX_EPISODE_CALLS; part += 1) {
    if (part > 0) {
      await pace();
    }
    const from = part * EPISODES_PER_CALL;
    const read = await call(
      uts,
      `/shows/${encodeURIComponent(showId)}/episodes`,
      { nextToken: `${from}:${EPISODES_PER_CALL}` },
    );
    if (!read.ok) {
      return read;
    }
    const parsed = v.safeParse(EpisodesSchema, read.body);
    if (!parsed.success) {
      return readFailure('changed');
    }
    const data = parsed.output.data;
    for (const raw of data.episodes) {
      const episode = v.safeParse(EpisodeSchema, raw);
      if (!episode.success) {
        continue;
      }
      const { id } = episode.output;
      const playEvents = (data.episodesPlayables[id] ?? []).flatMap(
        ({ playableId }) => {
          const event = v.safeParse(
            PlayEventSchema,
            data.playables[playableId]?.playEvent,
          );
          return event.success ? [event.output] : [];
        },
      );
      episodes.push({
        ...episode.output,
        isWatched: data.episodesContentPersonalizedInfo[id]?.isWatched ?? false,
        playEvents,
      });
    }
    const total = data.totalEpisodeCount ?? 0;
    if (
      data.episodes.length < EPISODES_PER_CALL ||
      from + EPISODES_PER_CALL >= total
    ) {
      break;
    }
  }
  return { episodes, ok: true };
};
