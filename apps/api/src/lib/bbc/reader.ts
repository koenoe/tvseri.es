import { BBC_IPLAYER_WATCH_PROVIDER } from '@tvseri.es/constants';
import { bbcRow } from '@tvseri.es/import';
import type { ConnectionLatest } from '@tvseri.es/schemas';
import { chunk } from '@tvseri.es/utils';

import { readFailure } from '@/lib/connections/http';
import {
  type CookieJar,
  cookieJar,
  jarSecret,
  openJar,
  secretFromCookies,
} from '@/lib/connections/jar';
import { reachedCredits } from '@/lib/connections/plays';
import {
  type HistoryEntry,
  type HistoryPage,
  MAX_FAILED_LOOKUPS,
  openFailure,
  type ReadFailure,
  type ServiceReader,
} from '@/lib/connections/reader';

import {
  type ActivityPlay,
  LABEL,
  PLAYS_PER_PAGE,
  readActivityPage,
} from './activity';
import {
  BBC_SITE,
  type BbcEpisode,
  readEpisodes,
  readProgramme,
} from './iplayer';
import { readActiveProfile } from './profile';

/**
 * BBC iPlayer for the sync. A play is dated by its latest event, so a rewatch
 * moves an episode to the top with a later date; the write path keeps the
 * date it stored first. The history is the active BBC profile's (a child's,
 * or the account holder's, stored as `NO_PROFILE`), so every sync checks the
 * session is still on the linked one.
 */

/** /programmes lookups at once, for episodes iPlayer no longer has */
const LOOKUPS_AT_ONCE = 4;

const LATEST_LOOKUPS = 20;

/**
 * iPlayer's own "ended", or the shared rule: the player often stops sending
 * "ended" (a heartbeat at 99 % is its last word). A live stream's `ended`
 * only means the stream stopped: it counts by its position alone.
 */
const watched = (play: ActivityPlay, episode: BbcEpisode) =>
  (!play.live && play.action === 'ended') ||
  (play.offset !== null &&
    reachedCredits({
      position: play.offset,
      runtime: episode.durationSeconds ?? 0,
    }));

/**
 * iPlayer's catalogue busy or down fails the page, and so does /programmes
 * for any episode, naming every busy one (asking no more after
 * `MAX_FAILED_LOOKUPS`): left out, its play would be behind the next sync's
 * cut-off for good. Only an episode in `readPast` (busy on too many runs) is
 * left out.
 */
const episodesOf = async (
  plays: ReadonlyArray<ActivityPlay>,
  readPast: ReadonlySet<string> = new Set(),
): Promise<
  | Readonly<{
      ok: true;
      /** Episodes /programmes answered for */
      answered: ReadonlyArray<string>;
      episodes: ReadonlyMap<string, BbcEpisode>;
    }>
  | ReadFailure
> => {
  // A live play without a position can't count: no need to know it
  const asked = plays.filter((play) => !play.live || play.offset !== null);
  const catalogue = await readEpisodes([
    ...new Set(asked.map((play) => play.pid)),
  ]);
  if (!catalogue.ok) {
    return catalogue;
  }
  const episodes = new Map(catalogue.episodes);
  const missing = asked.filter((play) => !episodes.has(play.pid));
  const answered: string[] = [];
  const busy = new Set<string>();
  for (const batch of chunk(missing, LOOKUPS_AT_ONCE)) {
    const found = await Promise.all(
      batch.map((play) => readProgramme(play.pid, play.versionPid)),
    );
    found.forEach((episode, at) => {
      const { pid } = batch[at]!;
      if (episode !== 'unavailable') {
        answered.push(pid);
        if (episode !== 'unknown') {
          episodes.set(episode.id, episode);
        }
      } else if (readPast.has(pid)) {
        console.warn(
          `[${LABEL}] episode ${pid} left out: /programmes busy run after run`,
        );
      } else {
        busy.add(pid);
      }
    });
    if (busy.size >= MAX_FAILED_LOOKUPS) {
      break;
    }
  }
  if (busy.size > 0) {
    return { busy: [...busy], ok: false, reason: 'unavailable' };
  }
  return { answered, episodes, ok: true };
};

/**
 * Stopped short by iPlayer's own measure: a position in an episode of known
 * length. Without either (or on a live stream) it can't be known.
 */
const stoppedShort = (play: ActivityPlay, episode: BbcEpisode) =>
  !play.live &&
  play.offset !== null &&
  episode.durationSeconds !== null &&
  episode.durationSeconds > 0 &&
  !watched(play, episode);

type ReadPlay = Readonly<{
  episode: BbcEpisode;
  /** The play's place in the whole history */
  index: number;
  play: ActivityPlay;
  unfinished: boolean;
}>;

/** Watched plays, and plays stopped short (newest first, as read) */
const readPlays = (
  plays: ReadonlyArray<ActivityPlay>,
  episodes: ReadonlyMap<string, BbcEpisode>,
  firstIndex: number,
) => {
  const list: ReadPlay[] = [];
  let unknown = 0;
  plays.forEach((play, at) => {
    const episode = episodes.get(play.pid);
    if (!episode) {
      unknown += play.live && play.offset === null ? 0 : 1;
      return;
    }
    const unfinished = stoppedShort(play, episode);
    if (unfinished || watched(play, episode)) {
      list.push({ episode, index: firstIndex + at, play, unfinished });
    }
  });
  return { list, unknown };
};

const readWatched = async (
  jar: CookieJar,
  page: number,
  readPast?: ReadonlySet<string>,
): Promise<Readonly<{ ok: true; page: HistoryPage }> | ReadFailure> => {
  const read = await readActivityPage(jar, page);
  if (!read.ok) {
    return read;
  }
  if (read.end) {
    return { ok: true, page: { entries: [], invalid: 0 } };
  }
  if (read.plays.length === 0 && read.invalid > 0) {
    return readFailure('changed');
  }
  const catalogue = await episodesOf(read.plays, readPast);
  if (!catalogue.ok) {
    return catalogue;
  }
  const { list, unknown } = readPlays(
    read.plays,
    catalogue.episodes,
    page * PLAYS_PER_PAGE,
  );
  if (unknown > 0) {
    console.warn(
      `[${LABEL}] ${unknown} plays left out: no catalogue knows them | Page: ${page}`,
    );
  }
  const entries: HistoryEntry[] = list.flatMap(
    ({ episode, index, play, unfinished }): HistoryEntry[] => {
      const row = bbcRow(episode, index, play.watchedAt);
      if (!unfinished) {
        return [{ key: play.pid, row, watchedAt: play.watchedAt }];
      }
      // An unfinished film is nothing to count or suggest
      return row
        ? [{ key: play.pid, row, unfinished: true, watchedAt: play.watchedAt }]
        : [];
    },
  );
  // A page of plays not yet watched has no entries but isn't the end; a
  // page without any play is
  const more = read.plays.length + read.invalid > 0;
  const { answered } = catalogue;
  return {
    ok: true,
    page: {
      ...(answered.length > 0 && { answered }),
      entries,
      invalid: read.invalid,
      more,
    },
  };
};

const latestOf = async (
  plays: ReadonlyArray<ActivityPlay>,
): Promise<ConnectionLatest | null> => {
  const newest = plays.slice(0, LATEST_LOOKUPS);
  const catalogue = await episodesOf(newest);
  if (!catalogue.ok) {
    return null;
  }
  const [first] = readPlays(newest, catalogue.episodes, 0).list.filter(
    ({ unfinished }) => !unfinished,
  );
  if (!first) {
    return null;
  }
  const { episode, play } = first;
  const isEpisode = bbcRow(episode, 0, play.watchedAt) !== null;
  return {
    episodeTitle: isEpisode ? episode.subtitle : null,
    title: episode.title,
    watchedAt: play.watchedAt,
  };
};

export const bbcReader: ServiceReader = {
  label: LABEL,
  link: async (cookies) => {
    const jar = cookieJar(cookies, BBC_SITE);
    const read = await readActivityPage(jar, 0);
    if (!read.ok) {
      return read;
    }
    // Every sync checks it, so a link that can't read it would never sync
    const active = await readActiveProfile(jar);
    if (!active.ok) {
      return active;
    }
    return {
      // The overview is a nicety: a catalogue outage doesn't stop the link
      latest: await latestOf(read.plays),
      ok: true,
      profileId: active.profile.id,
      profileName: active.profile.name,
      secret: secretFromCookies(jar.cookies()),
      total: read.end ? 0 : (read.total ?? read.plays.length),
    };
  },
  open: async (secret, profileId) => {
    const jar = openJar(secret, BBC_SITE);
    if (!jar) {
      return readFailure('read-failed');
    }
    // The session reads whichever profile it's on: if that's no longer the
    // linked one, stop rather than mix someone else's history in
    const active = await readActiveProfile(jar);
    if (!active.ok) {
      return openFailure(active, secret, jarSecret(jar, secret));
    }
    if (active.profile.id !== profileId) {
      return openFailure(
        readFailure('profile-changed'),
        secret,
        jarSecret(jar, secret),
      );
    }
    return {
      ok: true,
      session: {
        // The sync loop pauses between pages
        readPage: (page, options) => readWatched(jar, page, options?.readPast),
        // Whatever the BBC renews on a read is stored after the page
        get secret() {
          return jarSecret(jar, secret);
        },
      },
    };
  },
  watchProvider: BBC_IPLAYER_WATCH_PROVIDER,
};
