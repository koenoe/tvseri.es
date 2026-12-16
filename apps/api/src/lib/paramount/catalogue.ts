import { DAY_MS } from '@tvseri.es/utils';
import * as v from 'valibot';

import {
  type CatalogueStep,
  prepareCatalogue,
} from '@/lib/connections/catalogue';
import { readFailure } from '@/lib/connections/http';
import type { CookieJar } from '@/lib/connections/jar';
import type { ReadFailure } from '@/lib/connections/reader';

import { getList, LABEL } from './client';

/**
 * Every show and film of a Paramount+ market, the list the records are asked
 * about: the site's own A–Z listings (All Shows, about 500; All Movies, about
 * 600). Each is a loadmore call for its token, then pages of 48: about 27
 * requests, kept in the shared catalogue store (../connections/catalogue.ts)
 * and listed again once a day for the whole market.
 */

/** A show by the slug its page and its records go by; a film by its content id */
export type ParamountTitle =
  | Readonly<{ kind: 'show'; slug: string }>
  | Readonly<{ id: string; kind: 'film' }>;

type Listing = 'films' | 'shows';

type Work = Readonly<{
  listing: Listing;
  /** Tiles gathered so far, held against the listing's total */
  listed: number;
  offset: number;
  /** Null until the loadmore call gave it */
  token: string | null;
  total: number | null;
}>;

const COLLECTION_OF: Readonly<Record<Listing, string>> = {
  films: 'movies-all',
  shows: 'browse-all',
};

/** The most a page gives: more asked for answers fewer (600 gave 20) */
const PAGE = 48;

/** Slugs and content ids go into paths and queries: anything else is a changed listing */
export const SLUG = /^[a-z0-9][a-z0-9_-]{0,127}$/i;
export const CONTENT_ID = /^[\w-]{1,64}$/;

const LoadmoreSchema = v.tuple([v.object({ token: v.string() })]);

const PageSchema = v.object({
  result: v.object({
    data: v.array(v.object({ href: v.string() })),
    total: v.pipe(v.number(), v.integer()),
  }),
  success: v.literal(true),
});

/** `/shows/{slug}/` or `/movies/video/{id}/` (a region's path may lead) */
const titleOf = (listing: Listing, href: string): ParamountTitle | null => {
  const parts = href.split('/').filter(Boolean);
  if (listing === 'shows') {
    const slug = parts[parts.indexOf('shows') + 1];
    return parts.includes('shows') && slug && SLUG.test(slug)
      ? { kind: 'show', slug }
      : null;
  }
  const id = parts.at(-1);
  return parts.includes('movies') && id && CONTENT_ID.test(id)
    ? { id, kind: 'film' }
    : null;
};

const stepOf =
  (
    jar: CookieJar,
    pace: () => Promise<void>,
  ): CatalogueStep<Work, ParamountTitle> =>
  async (work) => {
    await pace();
    const { listing, listed, offset, token, total } = work;
    if (token === null) {
      const read = await getList(
        jar,
        `/carousels/collections/${COLLECTION_OF[listing]}/loadmore/xhr/start/0/`,
      );
      if (!read.ok) {
        return read;
      }
      const parsed = v.safeParse(LoadmoreSchema, read.body);
      if (!parsed.success) {
        console.error(
          `[${LABEL}] the ${listing} listing's start answered out of shape`,
        );
        return readFailure('changed');
      }
      return { entries: [], work: { ...work, token: parsed.output[0].token } };
    }
    const read = await getList(
      jar,
      `/carousels/collections/configItems/rg/${encodeURIComponent(token)}/offset/${offset}/limit/${PAGE}/`,
    );
    if (!read.ok) {
      return read;
    }
    const parsed = v.safeParse(PageSchema, read.body);
    if (!parsed.success) {
      console.error(
        `[${LABEL}] a ${listing} listing page answered out of shape`,
      );
      return readFailure('changed');
    }
    const { data } = parsed.output.result;
    const entries = data.map(({ href }) => titleOf(listing, href));
    if (entries.some((entry) => entry === null)) {
      console.error(
        `[${LABEL}] a ${listing} listing page held a link of another shape`,
      );
      return readFailure('changed');
    }
    const whole = total ?? parsed.output.result.total;
    const now = listed + data.length;
    if (data.length > 0 && now < whole) {
      return {
        entries: entries as ParamountTitle[],
        work: { ...work, listed: now, offset: offset + PAGE, total: whole },
      };
    }
    // Short of its total, the market would read as fewer titles than it has
    if (now !== whole || whole === 0) {
      console.error(
        `[${LABEL}] the ${listing} listing ended at ${now} of ${whole}`,
      );
      return readFailure('changed');
    }
    return {
      entries: entries as ParamountTitle[],
      work:
        listing === 'shows'
          ? { listed: 0, listing: 'films', offset: 0, token: null, total: null }
          : null,
    };
  };

export type PreparedCatalogue =
  | Readonly<{
      films: ReadonlyArray<string>;
      ok: true;
      shows: ReadonlyArray<string>;
    }>
  /** Listed some, or out of time: the next step goes on */
  | Readonly<{ ok: true; pending: true }>
  | ReadFailure;

export const prepareParamountCatalogue = async ({
  builder,
  hasTime,
  jar,
  kids,
  market,
  now,
  pace,
}: Readonly<{
  /** Whose listing this is: each builder keeps its own progress */
  builder: string;
  hasTime: () => boolean;
  jar: CookieJar;
  /** A kids profile may list fewer titles than the market's */
  kids: boolean;
  market: string;
  now: number;
  pace: () => Promise<void>;
}>): Promise<PreparedCatalogue> => {
  const prepared = await prepareCatalogue<Work, ParamountTitle>({
    builder,
    // The listings can't say what's new: the whole of both, daily
    freshness: {
      rebuildAfter: 20 * (DAY_MS / 24),
      refreshAfter: 20 * (DAY_MS / 24),
    },
    hasTime,
    keyOf: (title) => (title.kind === 'show' ? title.slug : title.id),
    name: `paramount:catalogue:${market}`,
    now,
    restricted: kids,
    start: () => ({
      listed: 0,
      listing: 'shows',
      offset: 0,
      token: null,
      total: null,
    }),
    step: stepOf(jar, pace),
  });
  if (!prepared.ok || 'pending' in prepared) {
    return prepared;
  }
  const shows = new Set<string>();
  const films = new Set<string>();
  for (const { entry } of prepared.entries) {
    if (entry.kind === 'show') {
      shows.add(entry.slug);
    } else {
      films.add(entry.id);
    }
  }
  return { films: [...films], ok: true, shows: [...shows] };
};
