import * as v from 'valibot';

import { DAY } from '@/lib/connections/catalogue';
import { readFailure } from '@/lib/connections/http';
import type { CookieJar } from '@/lib/connections/jar';
import { MAX_FAILED_LOOKUPS, type ReadFailure } from '@/lib/connections/reader';
import { getCacheItems, setCacheItem } from '@/lib/db/cache';

import { BOT_CHECK, getList, LABEL } from './client';

/**
 * A show's episodes as its page lists them: numbers, titles and runtimes by
 * content id. The records name only a content id and a position, so this
 * names a played episode and gives the runtime the finished rule needs.
 * Not personal (the same list answers signed out), so it's shared per
 * market and show in the cache table, read the first time a member has a
 * play of the show, and read again when a play names an episode it lacks
 * (a new one) or it was stored without the show's title. Only what the row needs is kept, never the viewer's own
 * progress the list also carries.
 */

export type Episode = Readonly<{
  /** '' when the list gives none */
  episode: string;
  /** `showTitle` read from the show's URL name: its list gives none */
  guessed?: true;
  /** Seconds; 0 when the list gives none */
  runtime: number;
  season: string;
  showTitle: string;
  title: string;
}>;

type StoredEpisode = Omit<Episode, 'showTitle'>;

/**
 * The show's title once, not per episode: a long show's list stays one small
 * item. Checked on read: a stored list in any other shape is read again.
 */
const StoredSchema = v.object({
  /** By content id */
  episodes: v.record(
    v.string(),
    v.object({
      episode: v.string(),
      runtime: v.number(),
      season: v.string(),
      title: v.string(),
    }),
  ),
  /** When it was read (epoch ms) */
  readAt: v.number(),
  showTitle: v.string(),
});

type Stored = v.InferOutput<typeof StoredSchema>;

/** 50 a page, as the site asks */
const PAGE = 50;
/** Past any show's length (2,000 episodes) */
const MAX_PAGES = 40;
const KEEP_SECONDS = (30 * DAY) / 1000;
/** A list read this recently isn't read again for a missing episode (a clip, a withdrawn one) */
const REREAD_AFTER = DAY / 4;

const ListSchema = v.object({
  result: v.object({
    data: v.array(v.unknown()),
    total: v.pipe(v.number(), v.integer()),
  }),
  success: v.literal(true),
});

const text = v.optional(v.nullable(v.string()), '');

const EpisodeSchema = v.object({
  content_id: v.pipe(v.string(), v.minLength(1)),
  duration_raw: v.optional(v.nullable(v.number()), 0),
  episode_number: text,
  episode_title: text,
  label: text,
  season_number: text,
  series_title: text,
});

const keyOf = (market: string, slug: string) =>
  `paramount:episodes:${market}:${slug}`;

/**
 * A show its list gives no title is named by its slug's words
 * (`blue_bloods`, Blue Bloods): kept for review, never dropped.
 */
const titleOfSlug = (slug: string) =>
  slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(' ');

const readList = async (
  jar: CookieJar,
  slug: string,
  pace: () => Promise<void>,
): Promise<
  | Readonly<{
      episodes: Record<string, StoredEpisode>;
      ok: true;
      showTitle: string;
    }>
  | ReadFailure
> => {
  const episodes: Record<string, StoredEpisode> = {};
  let showTitle = '';
  for (let page = 0; page < MAX_PAGES; page++) {
    await pace();
    const read = await getList(
      jar,
      `/shows/${slug}/xhr/episodes/page/${page}/size/${PAGE}/xs/0/season/0/`,
    );
    if (!read.ok) {
      return read;
    }
    const list = v.safeParse(ListSchema, read.body);
    if (!list.success) {
      return readFailure('changed');
    }
    for (const item of list.output.result.data) {
      const parsed = v.safeParse(EpisodeSchema, item);
      if (parsed.success) {
        const each = parsed.output;
        showTitle ||= each.series_title ?? '';
        episodes[each.content_id] = {
          episode: String(each.episode_number),
          runtime: each.duration_raw ?? 0,
          season: String(each.season_number),
          title: each.episode_title || each.label || '',
        };
      }
    }
    const { data, total } = list.output.result;
    if (data.length < PAGE || (page + 1) * PAGE >= total) {
      // Episodes said, none in the known shape: the list changed
      return total > 0 && Object.keys(episodes).length === 0
        ? readFailure('changed')
        : { episodes, ok: true, showTitle };
    }
  }
  // Past any show's length: the first 2,000 name what they can
  console.warn(
    `[${LABEL}] ${slug}'s episode list read to its first ${MAX_PAGES} pages`,
  );
  return { episodes, ok: true, showTitle };
};

export type Named = Readonly<{
  /** By content id */
  episodes: ReadonlyMap<string, Episode>;
  /** Shows whose list couldn't be read now (busy, gone or odd), by slug */
  failed: ReadonlyMap<string, ReadFailure>;
  /** Played ids their show's list (read) doesn't hold: a clip, a withdrawn episode */
  unlisted: number;
  ok: true;
}>;

/**
 * The episodes `wanted` names, by show slug: stored lists first, a list
 * read again when it lacks one of them. A signed-out session fails the
 * whole, as do odd lists in a row (the lists changed, not one show); a show
 * busy, gone or odd on its own is the caller's to weigh.
 */
export const nameEpisodes = async ({
  jar,
  market,
  now,
  pace,
  readPast,
  wanted,
}: Readonly<{
  jar: CookieJar;
  market: string;
  now: number;
  pace: () => Promise<void>;
  /** Shows the sync has given up waiting for: one busy fails nothing */
  readPast: ReadonlySet<string>;
  /** Content ids by show slug */
  wanted: ReadonlyMap<string, ReadonlyArray<string>>;
}>): Promise<Named | ReadFailure> => {
  const slugs = [...wanted.keys()];
  const stored = await getCacheItems<unknown>(
    slugs.map((slug) => keyOf(market, slug)),
  );
  const episodes = new Map<string, Episode>();
  const failed = new Map<string, ReadFailure>();
  let unlisted = 0;
  let odd = 0;
  /** Lists read now without their title, in a row */
  let untitled = 0;
  for (const slug of slugs) {
    const parsed = v.safeParse(StoredSchema, stored.get(keyOf(market, slug)));
    const known = parsed.success ? parsed.output : undefined;
    const ids = wanted.get(slug) ?? [];
    const lacks = !known || ids.some((id) => !known.episodes[id]);
    let list = known?.episodes ?? {};
    let showTitle = known?.showTitle ?? '';
    // A list stored without its title is read again too: complete, it would
    // otherwise name its plays by the slug (or fail a page of such shows)
    // for as long as it's kept
    if (
      (lacks || !known?.showTitle) &&
      (!known || now - known.readAt >= REREAD_AFTER)
    ) {
      const read = await readList(jar, slug, pace);
      if (read.ok) {
        odd = 0;
        // A show may lack its title; lists in a row without theirs are the
        // lists' shape changing, as odd lists are. One stored without it
        // before is the same show again, not a sign
        if (read.showTitle) {
          untitled = 0;
        } else if (!known || known.showTitle) {
          untitled += 1;
          if (untitled >= MAX_FAILED_LOOKUPS) {
            return readFailure('changed');
          }
        }
        // An episode the list no longer holds (withdrawn) keeps naming its plays
        list = { ...list, ...read.episodes };
        // A glitch that drops the title keeps the one read before
        showTitle = read.showTitle || showTitle;
        try {
          await setCacheItem<Stored>(
            keyOf(market, slug),
            { episodes: list, readAt: now, showTitle },
            { ttl: KEEP_SECONDS },
          );
        } catch (error) {
          // Unstored (too long a list for one item), the list read still names this run
          console.warn(`[${LABEL}] ${slug}'s episode list not stored`, error);
        }
      } else {
        odd = read.reason === 'changed' ? odd + 1 : 0;
        if (
          read === BOT_CHECK ||
          read.reason === 'signed-out' ||
          odd >= MAX_FAILED_LOOKUPS
        ) {
          return read;
        }
        // Read again for its title alone, the stored list names every play
        // as before; only a list that lacks one fails the show
        if (lacks) {
          failed.set(slug, read);
          if (read.reason === 'unavailable' && !readPast.has(slug)) {
            // Busy: the page fails on it, so the rest needn't be asked now
            break;
          }
          continue;
        }
      }
    }
    for (const id of ids) {
      const episode = list[id];
      if (episode) {
        episodes.set(
          id,
          showTitle
            ? { ...episode, showTitle }
            : { ...episode, guessed: true, showTitle: titleOfSlug(slug) },
        );
      } else {
        unlisted += 1;
      }
    }
  }
  return { episodes, failed, ok: true, unlisted };
};
