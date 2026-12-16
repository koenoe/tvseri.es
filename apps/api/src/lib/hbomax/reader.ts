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
  type CatalogueShow,
  type CatalogueVideo,
  prepareCatalogue,
  prepareShows,
} from './catalogue';
import {
  type HboSession,
  LABEL,
  mintBearer,
  openHbo,
  readProfile,
} from './client';
import { listPageOf, listShowsPageOf, nameVideos } from './content';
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

type MarketShows = Readonly<{
  own: ReadonlySet<string>;
  showNames: ReadonlyMap<string, string>;
  videos: ReadonlyArray<Listed<CatalogueVideo>>;
}>;

/**
 * The market's series & miniseries (from `/content/shows`): places every
 * season-only episode into its show AND matches the member's watchlist /
 * In progress titles by name in one shared daily pass.
 *
 * Returns `null` while the listing is still being built (hands over to the
 * next step). When the listing fails (other than `signed-out`), falls back to
 * unplaced episodes and no watchlist shows so `candidatesOf` asks about every
 * title rather than silently missing a play.
 */
const marketShowsFor = async (
  session: HboSession,
  profileId: string,
  kids: boolean,
  plan: SweepPlan,
  videos: ReadonlyArray<Listed<CatalogueVideo>>,
  hasTime: () => boolean,
  pace: () => Promise<void>,
): Promise<MarketShows | null | ReadFailure> => {
  const hasSeasonOnly = videos.some(({ entry }) => entry.season && !entry.show);
  const wanted = new Set(plan.titles.map(titleKey).filter(Boolean));
  const needsNames = !plan.full && wanted.size > 0;
  if (!hasSeasonOnly && !needsNames) {
    return { own: new Set(), showNames: new Map(), videos };
  }
  const listShowsPage = listShowsPageOf(session);
  const prepared = await prepareShows({
    builder: profileId,
    hasTime,
    kids,
    listShowsPage: async (showType, page) => {
      await pace();
      return listShowsPage(showType, page);
    },
    market: session.market,
    now: Date.now(),
  });
  if (!prepared.ok) {
    if (
      prepared.reason === 'signed-out' ||
      (!hasSeasonOnly && prepared.reason === 'unavailable')
    ) {
      return prepared;
    }
    console.error(
      hasSeasonOnly
        ? `[${LABEL}] the market's shows unreadable (${prepared.reason}): episodes unplaced`
        : `[${LABEL}] the market's shows unnamed (${prepared.reason}): no watchlist shows tonight`,
    );
    return { own: new Set(), showNames: new Map(), videos };
  }
  if ('pending' in prepared) {
    return null;
  }
  return applyMarketShows(prepared.shows, videos, wanted, needsNames);
};

const applyMarketShows = (
  shows: ReadonlyArray<CatalogueShow>,
  videos: ReadonlyArray<Listed<CatalogueVideo>>,
  wanted: ReadonlySet<string>,
  needsNames: boolean,
): MarketShows => {
  const seasonShow = new Map<string, string>();
  const showNames = new Map<string, string>();
  const own = new Set<string>();
  for (const show of shows) {
    if (show.name) {
      showNames.set(show.id, show.name);
      if (needsNames && wanted.has(titleKey(show.name))) {
        own.add(show.id);
      }
    }
    for (const season of show.seasons) {
      seasonShow.set(season, show.id);
    }
  }
  const placed = videos.map((listed) => {
    const { season, show } = listed.entry;
    const placedIn = !show && season ? seasonShow.get(season) : undefined;
    return placedIn
      ? { ...listed, entry: { id: listed.entry.id, show: placedIn } }
      : listed;
  });
  return { own, showNames, videos: placed };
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
  const market = await marketShowsFor(
    session,
    profileId,
    kids,
    plan,
    catalogue.videos,
    hasTime,
    pace,
  );
  if (market === null) {
    return { ok: true, pending: 'listed' };
  }
  if ('ok' in market) {
    return market;
  }
  const { own, showNames, videos } = market;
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
  // Each play keeps its show (and name when listed), for naming one whose answer links none
  const items = playsOf(read.markers).map((play) => {
    const show = showOf.get(play.videoId);
    const showName = show ? showNames.get(show) : undefined;
    return show ? { ...play, show, ...(showName && { showName }) } : play;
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
  readPast: ReadonlySet<string> | undefined,
): Promise<
  | Readonly<{
      answered: ReadonlyArray<string>;
      entries: ReadonlyArray<HistoryEntry>;
      ok: true;
    }>
  | ReadFailure
> => {
  const named = await nameVideos(
    session,
    plays.map(({ videoId }) => videoId),
    pace,
    new Map(
      plays.flatMap(({ show, videoId }) => (show ? [[videoId, show]] : [])),
    ),
    new Map(
      plays.flatMap(({ show, showName }) =>
        show && showName ? [[show, showName]] : [],
      ),
    ),
    readPast,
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
  return { answered: named.answered, entries, ok: true };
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
          entriesOf: (plays, firstIndex, { readPast }) =>
            entriesOf(session, plays, firstIndex, pace, readPast),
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
