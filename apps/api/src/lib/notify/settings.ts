import {
  NOTIFICATION_KINDS,
  type NotificationSettings,
} from '@tvseri.es/schemas';

import { listConnectionSummaries } from '@/lib/db/connections';
import { getLastFollow } from '@/lib/db/follow';
import { readMember } from '@/lib/db/notifications';
import { withTmdbCap } from '@/lib/upstream/requestCap';
import { orLeaveOut } from '@/utils/orLeaveOut';

import { readFollower } from './followerNews';
import { readNotifyShows } from './readShows';
import { syncStateOf } from './syncState';
import { followedArt, upcomingOf } from './upcoming';

/** Days ahead the page looks for each row's next one */
const AHEAD_DAYS = 45;
/** Season reads one view may make at TMDB (cached ones are free) */
const MAX_SEASON_CALLS = 12;

const lastFollowerOf = async (
  userId: string,
): Promise<NotificationSettings['next']['followers']> => {
  const last = await getLastFollow(userId);
  const follower = last && (await readFollower(userId, last.followerId));
  return follower
    ? { at: last.at, level: follower.level, username: follower.username }
    : null;
};

const NOTHING_AHEAD = { episodes: null, finished: null, seasons: null };

/** The ticked posters behind Finished series' next one */
const FINISHED_POSTERS = 2;

type Read = Awaited<ReturnType<typeof readNotifyShows>>;

const finishedPosters = (
  { finished }: Read,
  next: NotificationSettings['next']['finished'],
) =>
  finished
    .filter(({ id, posterImage }) => posterImage && id !== next?.seriesId)
    .slice(0, FINISHED_POSTERS)
    .map(({ posterImage }) => posterImage);

/**
 * The app's Notifications page: what is stopped, and for each row what the
 * member would get next. A row whose reads fail shows none.
 */
export const getNotificationSettings = async (
  userId: string,
  now: number,
): Promise<NotificationSettings> => {
  const [member, connections, followers, read] = await Promise.all([
    readMember(userId, now),
    listConnectionSummaries(userId),
    orLeaveOut('Notifications: follower', () => lastFollowerOf(userId)),
    orLeaveOut('Notifications: series', () =>
      withTmdbCap(MAX_SEASON_CALLS, () =>
        readNotifyShows(userId, now, AHEAD_DAYS),
      ),
    ),
  ]);
  const syncs = connections.map(syncStateOf);
  const named = (isStopped: boolean) =>
    syncs
      .filter(({ stopped }) => (stopped !== null) === isStopped)
      .map(({ service }) => service);
  const ahead = read ? upcomingOf(read.shows, now, member.zone) : NOTHING_AHEAD;
  return {
    art: {
      finished: read ? finishedPosters(read, ahead.finished) : [],
      followed: read ? followedArt(read.shows, ahead, now) : [],
    },
    next: {
      ...ahead,
      followers: followers ?? null,
      syncs: { running: named(false), stopped: named(true) },
    },
    off: NOTIFICATION_KINDS.filter((kind) => member.off.has(kind)),
  };
};
