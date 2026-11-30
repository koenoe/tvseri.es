import { HBO_MAX_WATCH_PROVIDER } from '@tvseri.es/constants';
import { hboRow } from '@tvseri.es/import';

import { readFailure } from '@/lib/connections/http';
import { createPacer } from '@/lib/connections/pace';
import type {
  HistoryEntry,
  PageRead,
  ReadFailure,
  ServiceReader,
} from '@/lib/connections/reader';

import { prepareCatalogue } from './catalogue';
import {
  type HboSession,
  LABEL,
  mintBearer,
  openHbo,
  readProfile,
} from './client';
import { listPageOf, nameVideos } from './content';
import { readMarkers } from './markers';
import { type Play, playsOf } from './plays';

/**
 * HBO Max for the sync. The browser's cookie becomes the account's bearer at
 * link; the bearer, as the reads leave it, is the stored secret. The
 * profile is the one selected server-side when linked: the token holds none.
 *
 * There is no list of plays: the history is the market's catalogue
 * (./catalogue.ts) asked about in batches, newest first by each marker's
 * date. Every step opens a fresh session, so page 0 of a step first makes
 * sure the catalogue is listed (a step that lists hands over to a fresh one,
 * `walking`), then sweeps every id once and keeps the plays for the step's
 * later pages. Pages are fixed slices of that list; only a page's own plays
 * are named.
 */

/** Plays a page: about three naming requests */
const PAGE_PLAYS = 50;

/** Catalogue and markers requests: by id, as the app fires them, but spaced */
const quickPauseMs = (random: () => number = Math.random) =>
  250 + Math.floor(random() * 500);

const always = () => true;

type Swept = Readonly<{
  invalid: number;
  ok: true;
  plays: ReadonlyArray<Play>;
}>;

/** The step's sweep: every played id in the market, or why not yet */
const sweep = async (
  session: HboSession,
  profileId: string,
  kids: boolean,
  hasTime: () => boolean,
  pace: () => Promise<void>,
): Promise<Swept | Readonly<{ ok: true; pending: true }> | ReadFailure> => {
  const listPage = listPageOf(session);
  const catalogue = await prepareCatalogue({
    builder: profileId,
    hasTime,
    kids,
    listPage: async (window, page) => {
      await pace();
      return listPage(window, page);
    },
    market: session.market,
    now: Date.now(),
  });
  if (!catalogue.ok || 'pending' in catalogue) {
    return catalogue;
  }
  const read = await readMarkers(
    session,
    [...new Set(catalogue.ids)],
    pace,
    hasTime,
  );
  if (!read.ok || 'outOfTime' in read) {
    return read.ok ? { ok: true, pending: true } : read;
  }
  return { invalid: read.invalid, ok: true, plays: playsOf(read.markers) };
};

const entriesOf = async (
  session: HboSession,
  plays: ReadonlyArray<Play>,
  firstIndex: number,
  pace: () => Promise<void>,
): Promise<
  Readonly<{ entries: ReadonlyArray<HistoryEntry>; ok: true }> | ReadFailure
> => {
  const named = await nameVideos(
    session,
    plays.map(({ videoId }) => videoId),
    pace,
  );
  if (!named.ok) {
    return named;
  }
  let unknown = 0;
  let nameless = 0;
  let episodes = 0;
  const entries = plays.flatMap((play, at): HistoryEntry[] => {
    const video = named.videos.get(play.videoId);
    episodes += video?.videoType === 'EPISODE' ? 1 : 0;
    if (video?.videoType === 'EPISODE' && !video.showName) {
      nameless += 1;
    }
    if (!video || (video.videoType === 'EPISODE' && !video.showName)) {
      unknown += 1;
      return [];
    }
    const { finished, key, watchedAt } = play;
    const row = hboRow(
      video,
      firstIndex + at,
      play.dateKnown ? watchedAt : null,
    );
    if (finished) {
      return [{ key, row, watchedAt }];
    }
    // An unfinished film is nothing to count or suggest
    return row ? [{ key, row, unfinished: true, watchedAt }] : [];
  });
  // Not one show named: the naming changed, and skipping them all would
  // read as no history
  if (episodes > 0 && nameless === episodes) {
    return readFailure('changed');
  }
  if (unknown > 0) {
    console.warn(
      `[${LABEL}] ${unknown} plays left out: the catalogue can’t name them`,
    );
  }
  return { entries, ok: true };
};

export const hbomaxReader: ServiceReader = {
  label: LABEL,
  link: async (cookies) => {
    const minted = await mintBearer(cookies);
    if (!minted.ok) {
      return minted;
    }
    const opened = await openHbo(minted.bearer);
    if (!opened.ok) {
      return opened;
    }
    const { me, session } = opened;
    const { profileId } = me;
    return {
      // Reading any play needs the market's catalogue: the first sync's job
      latest: null,
      ok: true,
      profileId,
      profileName: (await readProfile(session, profileId))?.name ?? null,
      // As the link's reads left it: any answer may renew it
      secret: session.bearer,
      total: null,
    };
  },
  open: async (secret, profileId) => {
    const opened = await openHbo(secret);
    if (!opened.ok) {
      return opened;
    }
    // The token reads whichever profile is selected now: on another, its
    // plays would be synced as this member's
    if (opened.me.profileId !== profileId) {
      return readFailure('profile-changed');
    }
    const { session } = opened;
    // Unread, it's taken as a kids one: that costs only its own listing
    // when the market has none, never a shrunken list for every member
    const kids = (await readProfile(session, profileId))?.ageRestricted ?? true;
    const pace = createPacer(undefined, undefined, quickPauseMs);
    let swept: Swept | null = null;
    return {
      ok: true,
      session: {
        readPage: async (
          page,
          { hasTime = always } = { hasTime: always },
        ): Promise<PageRead | ReadFailure> => {
          if (!swept) {
            const read = await sweep(session, profileId, kids, hasTime, pace);
            if (!read.ok) {
              return read;
            }
            if ('pending' in read) {
              return { ok: true, walking: { page, token: 'catalogue' } };
            }
            swept = read;
          }
          const plays = swept.plays.slice(
            page * PAGE_PLAYS,
            (page + 1) * PAGE_PLAYS,
          );
          const more = (page + 1) * PAGE_PLAYS < swept.plays.length;
          // Markers out of shape are counted once, on the first page
          const invalid = page === 0 ? swept.invalid : 0;
          if (plays.length === 0) {
            return { ok: true, page: { entries: [], invalid, more } };
          }
          const read = await entriesOf(session, plays, page * PAGE_PLAYS, pace);
          return read.ok
            ? { ok: true, page: { entries: read.entries, invalid, more } }
            : read;
        },
        // A 10-year bearer, but any answer may renew it
        get secret() {
          return session.bearer;
        },
      },
    };
  },
  watchProvider: HBO_MAX_WATCH_PROVIDER,
};
