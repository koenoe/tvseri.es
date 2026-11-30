import * as v from 'valibot';

import { readFailure } from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

import { getHbo, type HboSession } from './client';

/**
 * My Stuff's Continue Watching (hbomax.com/my-stuff?tab=continue-watching),
 * the CMS collection fetched by its alias as the research did. It holds
 * what's in progress and the episode up next, never the ones just finished,
 * so a nightly run asks about its shows whole. Items carry a `links.delete`
 * ("remove from Continue Watching"): never followed.
 */

const ALIAS = 'my-stuff-page-rail-continue-watching';
/** The research's page size; the rail drops titles after 90 days, so one page holds it */
const ITEMS = 100;

const IdSchema = v.pipe(v.string(), v.regex(/^[\w-]{1,64}$/));

const LinkSchema = v.object({ data: v.nullish(v.object({ id: v.string() })) });

const CollectionSchema = v.object({
  data: v.object({ type: v.literal('collection') }),
  included: v.optional(
    v.array(
      v.object({
        id: v.string(),
        meta: v.optional(
          v.object({
            analytics: v.optional(
              v.object({ contentId: v.optional(v.string()) }),
            ),
          }),
        ),
        relationships: v.optional(
          v.object({
            show: v.optional(LinkSchema),
            video: v.optional(LinkSchema),
          }),
        ),
        type: v.string(),
      }),
    ),
    [],
  ),
});

export type Watching = Readonly<{
  /** Their shows, asked about whole */
  shows: ReadonlySet<string>;
  /** Each video's show, for one the catalogue doesn't list */
  showOf: ReadonlyMap<string, string>;
  videos: ReadonlyArray<string>;
}>;

export const readContinueWatching = async (
  session: HboSession,
): Promise<(Watching & Readonly<{ ok: true }>) | ReadFailure> => {
  const read = await getHbo(
    session,
    `${session.hosts.content}/cms/collections/${ALIAS}?include=default&page[items.size]=${ITEMS}`,
  );
  if (!read.ok) {
    return read;
  }
  const parsed = v.safeParse(CollectionSchema, read.body);
  if (!parsed.success) {
    return readFailure('changed');
  }
  const videos = new Set<string>();
  const shows = new Set<string>();
  const showOf = new Map<string, string>();
  const valid = (id: string | undefined) =>
    id !== undefined && v.is(IdSchema, id) ? id : undefined;
  for (const { id, meta, relationships, type } of parsed.output.included) {
    if (type === 'collectionItem') {
      for (const video of [
        valid(meta?.analytics?.contentId),
        valid(relationships?.video?.data?.id ?? undefined),
      ]) {
        if (video) {
          videos.add(video);
        }
      }
    } else if (type === 'video' && valid(id)) {
      videos.add(id);
      const show = valid(relationships?.show?.data?.id ?? undefined);
      if (show) {
        shows.add(show);
        showOf.set(id, show);
      }
    } else if (type === 'show' && valid(id)) {
      shows.add(id);
    }
  }
  return { ok: true, showOf, shows, videos: [...videos] };
};
