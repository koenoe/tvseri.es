import { HBO_MAX_WATCH_PROVIDER } from '@tvseri.es/constants';
import { hboRow, titleKey } from '@tvseri.es/import';

import { candidatesOf, showsPlayed } from '@/lib/connections/candidates';
import type { Listed } from '@/lib/connections/catalogue';
import { readFailure } from '@/lib/connections/http';
import { createPacer, pauseMs } from '@/lib/connections/pace';
import { noneNamed } from '@/lib/connections/plays';
import {
  FULL_SWEEP,
  type HistoryEntry,
  openFailure,
  type ReadFailure,
  type ServiceReader,
  type SweepPlan,
} from '@/lib/connections/reader';
import { type SweepRead, sweptPages } from '@/lib/connections/sweptPages';

import {
  type CatalogueVideo,
  prepareCatalogue,
  prepareSeasonShows,
  prepareShowNames,
} from './catalogue';
import {
  type HboSession,
  LABEL,
  mintBearer,
  openHbo,
  readProfile,
} from './client';
import { listPageOf, nameShows, nameVideos, placeSeasons } from './content';
import { readContinueWatching, type Watching } from './continueWatching';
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
 * `walking`), then sweeps the ids once and keeps the plays for the step's
 * later pages (../connections/sweptPages.ts); only a page's own plays are
 * named. A full sweep asks about every id; a member's other nights only
 * about the candidates (../connections/candidates.ts), with Continue
 * Watching's (./continueWatching.ts).
 */

/** Plays a page: about three naming requests */
const PAGE_PLAYS = 50;

/** Catalogue and markers requests: by id, as the app fires them, but spaced */
const quickPauseMs = () => pauseMs(250, 500);

/** Out of time past the catalogue: the next step sweeps again */
const STALLED = { ok: true, pending: 'stalled' } as const;

/**
 * Continue Watching for a night that asks only about candidates; null for a
 * full sweep, or when the rail can't be read: a changed rail must never
 * read as nothing new, so every id is asked instead
 */
const watchingFor = async (
  session: HboSession,
  plan: SweepPlan,
  pace: () => Promise<void>,
): Promise<(Watching & Readonly<{ ok: true }>) | null | ReadFailure> => {
  if (plan.full) {
    return null;
  }
  await pace();
  const read = await readContinueWatching(session);
  if (read.ok) {
    return read;
  }
  if (read.reason === 'signed-out' || read.reason === 'unavailable') {
    return read;
  }
  console.error(
    `[${LABEL}] Continue Watching unread (${read.reason}): asking about every title`,
  );
  return null;
};

/**
 * The rail's shows, each video placed by the rail's own link or else the
 * catalogue's: the research saw the rail's ids, not how it links shows
 */
const watchingShows = (
  watching: Watching,
  showOf: ReadonlyMap<string, string>,
  listed: ReadonlySet<string>,
): ReadonlySet<string> => {
  const shows = new Set(watching.shows);
  let unplaced = 0;
  for (const video of watching.videos) {
    const show = showOf.get(video);
    if (show) {
      shows.add(show);
    } else if (!listed.has(video)) {
      unplaced += 1;
    }
  }
  if (unplaced > 0) {
    // A film on the rail is in no show; a title the catalogue lacks is worth seeing
    console.warn(
      `[${LABEL}] ${unplaced} Continue Watching titles in no show the catalogue knows`,
    );
  }
  return shows;
};

/**
 * The market's videos, each episode in its show: by its own link, or by its
 * season's show (the listing links only the season since 3 Dec 2026); null
 * while the seasons are being placed. Seasons that can't be placed leave
 * their episodes in no show: a night that finds none asks about every title
 * (../connections/candidates.ts), the safety net
 */
const placedVideos = async (
  session: HboSession,
  profileId: string,
  kids: boolean,
  videos: ReadonlyArray<Listed<CatalogueVideo>>,
  hasTime: () => boolean,
  pace: () => Promise<void>,
): Promise<ReadonlyArray<Listed<CatalogueVideo>> | null | ReadFailure> => {
  if (!videos.some(({ entry }) => entry.season && !entry.show)) {
    return videos;
  }
  const placed = await prepareSeasonShows({
    builder: profileId,
    hasTime,
    kids,
    market: session.market,
    now: Date.now(),
    placeSeasons: async (ids) => {
      await pace();
      return placeSeasons(session, ids);
    },
    videos,
  });
  if (!placed.ok) {
    // Only the session's end stops the run: anything else (a refused
    // include, an outage) leaves the night to ask about every title
    if (placed.reason === 'signed-out') {
      return placed;
    }
    console.error(
      `[${LABEL}] the market's seasons unplaced (${placed.reason}): their episodes in no show`,
    );
    return videos;
  }
  if ('pending' in placed) {
    return null;
  }
  return videos.map((listed) => {
    const { season, show } = listed.entry;
    const placedIn = !show && season ? placed.shows.get(season) : undefined;
    return placedIn
      ? { ...listed, entry: { id: listed.entry.id, show: placedIn } }
      : listed;
  });
};

/**
 * The shows on the member's watchlist and In progress that HBO Max names
 * the same, from the market's show list; null while it's being named
 */
const ownShowsFor = async (
  session: HboSession,
  profileId: string,
  kids: boolean,
  plan: SweepPlan,
  videos: ReadonlyArray<Listed<CatalogueVideo>>,
  hasTime: () => boolean,
  pace: () => Promise<void>,
): Promise<ReadonlySet<string> | null | ReadFailure> => {
  const wanted = new Set(plan.titles.map(titleKey).filter(Boolean));
  if (plan.full || wanted.size === 0) {
    return new Set();
  }
  const named = await prepareShowNames({
    builder: profileId,
    hasTime,
    kids,
    market: session.market,
    nameShows: (ids) => nameShows(session, ids, pace),
    now: Date.now(),
    videos,
  });
  if (!named.ok) {
    if (named.reason === 'signed-out' || named.reason === 'unavailable') {
      return named;
    }
    // Only the watchlist's shows go: the rest of the night still holds
    console.error(
      `[${LABEL}] the market's shows unnamed (${named.reason}): no watchlist shows tonight`,
    );
    return new Set();
  }
  if ('pending' in named) {
    return null;
  }
  return new Set(
    named.shows.flatMap(({ id, name }) =>
      wanted.has(titleKey(name)) ? [id] : [],
    ),
  );
};

/** The step's sweep: every played id the plan asks about, or why not yet */
const sweep = async (
  session: HboSession,
  profileId: string,
  kids: boolean,
  plan: SweepPlan,
  hasTime: () => boolean,
  pace: () => Promise<void>,
): Promise<SweepRead<Play>> => {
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
  if (!catalogue.ok) {
    return catalogue;
  }
  if ('pending' in catalogue) {
    return { ok: true, pending: 'listed' };
  }
  const videos = await placedVideos(
    session,
    profileId,
    kids,
    catalogue.videos,
    hasTime,
    pace,
  );
  if (videos === null) {
    return { ok: true, pending: 'listed' };
  }
  if ('ok' in videos) {
    return videos;
  }
  const own = await ownShowsFor(
    session,
    profileId,
    kids,
    plan,
    videos,
    hasTime,
    pace,
  );
  if (own === null) {
    return { ok: true, pending: 'listed' };
  }
  if ('ok' in own) {
    return own;
  }
  if (!hasTime()) {
    return STALLED;
  }
  const watching = await watchingFor(session, plan, pace);
  if (watching?.ok === false) {
    return watching;
  }
  const showOf = new Map(watching?.showOf);
  for (const { entry } of videos) {
    if (entry.show) {
      showOf.set(entry.id, entry.show);
    }
  }
  const asked = watching
    ? [
        ...candidatesOf(
          videos,
          ({ show }) => show,
          plan,
          new Set([
            ...own,
            ...watchingShows(
              watching,
              showOf,
              new Set(videos.map(({ entry }) => entry.id)),
            ),
          ]),
          LABEL,
        ).map(({ id }) => id),
        ...watching.videos,
      ]
    : videos.map(({ entry }) => entry.id);
  const read = await readMarkers(session, [...new Set(asked)], pace, hasTime);
  if (!read.ok || 'outOfTime' in read) {
    return read.ok ? STALLED : read;
  }
  // Each play keeps its show, for naming one whose answer links none
  const items = playsOf(read.markers).map((play) => {
    const show = showOf.get(play.videoId);
    return show ? { ...play, show } : play;
  });
  return {
    invalid: read.invalid,
    items,
    ok: true,
    shows: showsPlayed(
      items,
      ({ videoId }) => showOf.get(videoId),
      ({ watchedAt }) => watchedAt,
    ),
  };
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
    new Map(
      plays.flatMap(({ show, videoId }) => (show ? [[videoId, show]] : [])),
    ),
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
  if (noneNamed(episodes, nameless)) {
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
  // The whole market is about 200 requests a member a night
  nightly: 'candidates',
  open: async (secret, profileId, plan = FULL_SWEEP) => {
    const opened = await openHbo(secret);
    if (!opened.ok) {
      return opened;
    }
    // The token reads whichever profile is selected now: on another, its
    // plays would be synced as this member's
    if (opened.me.profileId !== profileId) {
      return openFailure(
        readFailure('profile-changed'),
        secret,
        opened.session.bearer,
      );
    }
    const { session } = opened;
    // Unread, it's taken as a kids one: that costs only its own listing
    // when the market has none, never a shrunken list for every member
    const profile = await readProfile(session, profileId);
    if (!profile) {
      // Every member unread would list on their own: worth seeing
      console.warn(`[${LABEL}] profile unread: not listing for the market`);
    }
    const kids = profile?.ageRestricted ?? true;
    const pace = createPacer(undefined, undefined, quickPauseMs);
    return {
      ok: true,
      session: {
        readPage: sweptPages<Play>({
          entriesOf: (plays, firstIndex) =>
            entriesOf(session, plays, firstIndex, pace),
          pageSize: PAGE_PLAYS,
          sweep: (hasTime) =>
            sweep(session, profileId, kids, plan, hasTime, pace),
        }),
        // A 10-year bearer, but any answer may renew it
        get secret() {
          return session.bearer;
        },
      },
    };
  },
  watchProvider: HBO_MAX_WATCH_PROVIDER,
};
