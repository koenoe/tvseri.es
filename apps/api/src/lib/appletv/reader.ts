import { APPLE_TV_WATCH_PROVIDER } from '@tvseri.es/constants';
import type { ConnectionLatest } from '@tvseri.es/schemas';
import { chunk } from '@tvseri.es/utils';

import { readFailure } from '@/lib/connections/http';
import { isOn } from '@/lib/connections/jar';
import { createPacer } from '@/lib/connections/pace';
import { newestFirst } from '@/lib/connections/plays';
import {
  type HistoryEntry,
  NO_PROFILE,
  type OpenFailure,
  openFailure,
  type PageCursor,
  type PageRead,
  type ReadFailure,
  type ReadPageOptions,
  type ServiceReader,
} from '@/lib/connections/reader';
import { afterOf, afterToken, sliceAfter } from '@/lib/connections/sweptPages';

import { readBootstrap } from './bootstrap';
import { appleTvShowsOf, pastEntries, shelfEntries } from './history';
import {
  checkSignedIn,
  FLAGS_PER_CALL,
  type Flags,
  readFlags,
  readShelf,
  readShowEpisodes,
  type ShelfItem,
  type ShelfPage,
  TOKEN_COOKIE,
  type Uts,
} from './uts';

/**
 * Apple TV+ for the sync. The session is the member's `media-user-token`
 * alone; it reads its own Apple ID's view, so there is no profile to keep
 * (family members each link their own).
 *
 * Apple keeps no dated play list. Its Recently Watched shelf lists finished
 * plays newest first, undated and capped at the last 225 or so; one flags
 * call per page dates its items. Older plays are only on each show's own
 * episodes. So the history is read in two parts, one page sequence:
 *
 * 1. The shelf, page by page (a nightly run stops here, usually on its first
 *    page, at the sync's cut-off).
 * 2. Past the shelf's end, every Apple TV+ show on the shelf is read episode
 *    by episode, and its finished plays not on the shelf are handed out in
 *    one list, newest first (the sync stops at the first entry older than
 *    its cut-off), 100 to a page. Only a run reading further back than the
 *    shelf gets here: a first sync of everything, or from a day the shelf
 *    doesn't reach. Plays inside the shelf's window that Apple left off it
 *    come in this part too, so a run that stops on the shelf misses them;
 *    none has been seen for Apple TV+.
 *
 * The page cursor names the part: `shelf:<Apple's token>`, then `past`, then
 * `past:<date>:<key>` of the last entry handed out. Part 2's list is built
 * again in each step of the sync (the shelf and the shows read anew), and a
 * resumed step carries on after that entry, so a play added meanwhile only
 * shifts the list, never repeats or skips what was handed out.
 */

const LABEL = 'APPLE TV SYNC';

const SITE = 'tv.apple.com';

/** Shelf slots per page: Apple's, fixed */
const SHELF_SLOTS = 20;

/** Entries per page past the shelf */
const PAST_PAGE = 100;

type Position =
  | Readonly<{ part: 'shelf'; token: string | null }>
  | Readonly<{
      after: Readonly<{ key: string; watchedAt: number }> | null;
      part: 'past';
    }>;

const encode = (position: Position): string => {
  if (position.part === 'shelf') {
    return `shelf:${position.token ?? ''}`;
  }
  const { after } = position;
  return after ? `past:${afterToken(after)}` : 'past';
};

/** A token this reader didn't write starts over at the shelf's top: re-reading is harmless */
const decode = (token: string): Position => {
  if (token.startsWith('shelf:')) {
    return { part: 'shelf', token: token.slice('shelf:'.length) || null };
  }
  if (token === 'past') {
    return { after: null, part: 'past' };
  }
  const after = token.startsWith('past:')
    ? afterOf(token.slice('past:'.length))
    : null;
  return after ? { after, part: 'past' } : { part: 'shelf', token: null };
};

const opened = async (
  token: string,
): Promise<Readonly<{ ok: true; uts: Uts }> | OpenFailure> => {
  const bootstrap = await readBootstrap();
  if (!bootstrap.ok) {
    return bootstrap;
  }
  const uts: Uts = { bootstrap, token };
  // An anonymous shelf looks like an empty history: only Apple's word on
  // the token tells them apart
  const signedIn = await checkSignedIn(uts);
  return signedIn.ok
    ? { ok: true, uts }
    : openFailure(signedIn, token, uts.token);
};

type Past = Readonly<{
  answered: ReadonlyArray<string>;
  entries: ReadonlyArray<HistoryEntry>;
}>;

/** One run's reads: the shelf and flags are kept, as part 2 walks the shelf again */
const historyOf = (uts: Uts, pace: () => Promise<void>) => {
  const shelf = new Map<string, ShelfPage>();
  const flags = new Map<string, Flags>();
  let past: Past | null = null;

  const shelfPage = async (
    token: string | null,
  ): Promise<(ShelfPage & Readonly<{ ok: true }>) | ReadFailure> => {
    const kept = shelf.get(token ?? '');
    if (kept) {
      return { ...kept, ok: true };
    }
    await pace();
    const read = await readShelf(uts, token);
    if (read.ok) {
      shelf.set(token ?? '', read);
    }
    return read;
  };

  const flagsOf = async (
    items: ReadonlyArray<ShelfItem>,
  ): Promise<Readonly<{ ok: true }> | ReadFailure> => {
    const missing = items.map(({ id }) => id).filter((id) => !flags.has(id));
    for (const batch of chunk([...new Set(missing)], FLAGS_PER_CALL)) {
      await pace();
      const read = await readFlags(uts, batch);
      if (!read.ok) {
        return read;
      }
      for (const [id, value] of read.flags) {
        flags.set(id, value);
      }
    }
    return { ok: true };
  };

  /** Part 2's whole list: the shelf walked to its end, then its Apple TV+ shows */
  const buildPast = async (
    hasTime: () => boolean,
    readPast: ReadonlySet<string>,
  ): Promise<Past | 'out-of-time' | ReadFailure> => {
    if (past) {
      return past;
    }
    const items: ShelfItem[] = [];
    let token: string | null = null;
    do {
      if (!shelf.has(token ?? '') && !hasTime()) {
        return 'out-of-time';
      }
      const page = await shelfPage(token);
      if (!page.ok) {
        return page;
      }
      items.push(...(page.items ?? []));
      token = page.items ? page.nextToken : null;
    } while (token !== null);
    if (!hasTime()) {
      return 'out-of-time';
    }
    const dated = await flagsOf(items);
    if (!dated.ok) {
      return dated;
    }
    const onShelf = new Set(items.map(({ id }) => id));
    const entries: HistoryEntry[] = [];
    const answered: string[] = [];
    for (const showId of appleTvShowsOf(items, flags)) {
      if (!hasTime()) {
        return 'out-of-time';
      }
      await pace();
      const read = await readShowEpisodes(uts, showId, pace);
      if (read.ok) {
        answered.push(showId);
        entries.push(...pastEntries(read.episodes, onShelf));
      } else if (read.reason !== 'unavailable') {
        return read;
      } else if (readPast.has(showId)) {
        console.warn(
          `[${LABEL}] show ${showId} left out: its episodes busy run after run`,
        );
      } else {
        // Left out, its older plays would be behind the next sync's cut-off
        return { ...read, busy: [showId] };
      }
    }
    past = { answered, entries: entries.sort(newestFirst) };
    return past;
  };

  const readShelfPart = async (
    page: number,
    token: string | null,
    options: ReadPageOptions,
  ): Promise<PageRead | ReadFailure> => {
    const read = await shelfPage(token);
    if (!read.ok) {
      return read;
    }
    if (!read.items) {
      // The shelf's end: on to the shows, in this same page
      return readPastPart(page, null, options);
    }
    const dated = await flagsOf(read.items);
    if (!dated.ok) {
      return dated;
    }
    if (read.items.length > 0 && read.items.every(({ id }) => !flags.has(id))) {
      // Every item on the shelf has flags: none at all is Apple's answer
      // changing shape, which would otherwise read as nothing watched
      return readFailure('changed');
    }
    const { entries, undated } = shelfEntries(
      read.items,
      flags,
      page * SHELF_SLOTS,
    );
    const next: Position =
      read.nextToken === null
        ? { after: null, part: 'past' }
        : { part: 'shelf', token: read.nextToken };
    return {
      next: { page: page + 1, token: encode(next) },
      ok: true,
      page: {
        entries: entries.map(({ entry }) => entry),
        invalid: read.invalid + undated,
        // A page of other apps' plays has no entries, with more after it
        more: true,
      },
    };
  };

  const readPastPart = async (
    page: number,
    after: Readonly<{ key: string; watchedAt: number }> | null,
    { hasTime, readPast = new Set() }: ReadPageOptions,
  ): Promise<PageRead | ReadFailure> => {
    const built = await buildPast(hasTime, readPast);
    if (built === 'out-of-time') {
      // Built again from the shelf's top in the next step
      return {
        ok: true,
        stalled: true,
        walking: { page, token: encode({ after, part: 'past' }) },
      };
    }
    if ('ok' in built) {
      return built;
    }
    const { items: entries, more } = sliceAfter(
      built.entries,
      after,
      PAST_PAGE,
    );
    const last = entries.at(-1);
    const next: PageCursor | null =
      more && last
        ? {
            page: page + 1,
            token: encode({
              after: { key: last.key, watchedAt: last.watchedAt },
              part: 'past',
            }),
          }
        : null;
    return {
      next,
      ok: true,
      page: {
        ...(built.answered.length > 0 && { answered: built.answered }),
        entries,
        invalid: 0,
      },
    };
  };

  return {
    flags,
    flagsOf,
    readPage: async (
      page: number,
      options: ReadPageOptions,
    ): Promise<PageRead | ReadFailure> => {
      const { from } = options;
      if (from === null && page > 0) {
        return { next: null, ok: true, page: { entries: [], invalid: 0 } };
      }
      const position = from
        ? decode(from.token)
        : ({ part: 'shelf', token: null } as const);
      return position.part === 'shelf'
        ? readShelfPart(page, position.token, options)
        : readPastPart(page, position.after, options);
    },
    shelfPage,
  };
};

/** The newest Apple TV+ play on the shelf's first page, for the card */
const latestOf = async (uts: Uts): Promise<ConnectionLatest | null> => {
  const history = historyOf(uts, async () => {});
  const page = await history.shelfPage(null);
  if (!page.ok || !page.items) {
    return null;
  }
  const dated = await history.flagsOf(page.items);
  if (!dated.ok) {
    return null;
  }
  const [first] = shelfEntries(page.items, history.flags, 0).entries;
  if (!first) {
    return null;
  }
  const { entry, item } = first;
  return item.type === 'Episode'
    ? {
        episodeTitle: item.title || null,
        title: item.showTitle,
        watchedAt: entry.watchedAt,
      }
    : { episodeTitle: null, title: item.title, watchedAt: entry.watchedAt };
};

export const appleTvReader: ServiceReader = {
  label: LABEL,
  link: async (cookies) => {
    const token = cookies.find(
      (cookie) => cookie.name === TOKEN_COOKIE && isOn(cookie, SITE),
    )?.value;
    if (!token) {
      return readFailure('signed-out');
    }
    const open = await opened(token);
    if (!open.ok) {
      return open;
    }
    // The overview is a nicety: a shelf that can't be read doesn't stop the link
    const latest = await latestOf(open.uts);
    return {
      latest,
      ok: true,
      profileId: NO_PROFILE,
      profileName: null,
      // Only the token, as the link's reads left it: nothing else in the jar
      // is needed, so nothing else is kept
      secret: open.uts.token,
      total: null,
    };
  },
  open: async (secret) => {
    if (!secret) {
      return readFailure('read-failed');
    }
    const open = await opened(secret);
    if (!open.ok) {
      return open;
    }
    // A resumed run's requests never go back to back
    const history = historyOf(open.uts, createPacer());
    return {
      ok: true,
      session: {
        readPage: (page, options) =>
          history.readPage(page, options ?? { hasTime: () => true }),
        // Any answer may renew the token
        get secret() {
          return open.uts.token;
        },
      },
    };
  },
  watchProvider: APPLE_TV_WATCH_PROVIDER,
};
