import type { ConnectionService, WatchSource } from '@tvseri.es/schemas';
import { DAY_MS } from '@tvseri.es/utils';

import { isFollowing } from '@/lib/db/follow';
import type { StoredEvent, StoredMember } from '@/lib/db/notifications';
import { readShowItems } from '@/lib/rollups';
import { getSeriesFacts } from '@/lib/seriesFacts';

import type { NotifyEvent } from './events';
import { followerWords, type NewFollower, readFollower } from './followerNews';
import type { Message, Told } from './plan';
import { backWords, firstSyncWords } from './syncWords';

type EventOf<K extends NotifyEvent['kind']> = Extract<NotifyEvent, { kind: K }>;

/** Past this it is no news any more */
const EVENT_LIFE_MS = DAY_MS;
/** A gap this long that nobody was told about: a service's fault, or ours */
const LONG_GAP_MS = 3 * DAY_MS;

/** The series the run brought in that was watched longest ago, and the last */
const spanOf = async (
  userId: string,
  { seriesIds, service }: EventOf<'first-sync'>,
) => {
  const source: WatchSource = `${service}-sync`;
  const watches = [...(await readShowItems(userId, seriesIds))].flatMap(
    ([id, items]) =>
      items
        .filter((item) => item.source === source && !item.dateUnknown)
        .map(({ watchedAt }) => ({ id, watchedAt })),
  );
  if (watches.length === 0) {
    return null;
  }
  const first = watches.reduce((a, b) => (b.watchedAt < a.watchedAt ? b : a));
  const last = watches.reduce((a, b) => (b.watchedAt > a.watchedAt ? b : a));
  const facts = await getSeriesFacts([first.id, last.id]);
  const from = facts.get(first.id)?.title;
  const to = facts.get(last.id)?.title;
  return from && to ? { first: from, last: to } : null;
};

const syncMessage = (
  service: ConnectionService,
  words: Message['words'],
  { sk }: StoredEvent,
  now: number,
  kind?: 'syncs',
): Message => ({
  data: { ...(kind && { kind }), open: { screen: 'connection', service } },
  expiresAt: now + EVENT_LIFE_MS,
  id: sk.slice(0, 64),
  thread: 'syncs',
  words,
});

/**
 * "Is back" answers a message that said it stopped. Without one, only after
 * days that brought nothing, when this night filled them in: a service that
 * changed something is nothing the member can act on, so that was silent.
 */
const backSince = (
  { episodes, nightly, service, since }: EventOf<'sync-back'>,
  told: Told,
  now: number,
): number | null =>
  told.stopped[service]?.at ??
  (nightly && episodes > 0 && now - since >= LONG_GAP_MS ? since : null);

const messageOf = async (
  userId: string,
  member: StoredMember,
  stored: StoredEvent,
  now: number,
): Promise<Message | null> => {
  const { event } = stored;
  if (event.kind === 'first-sync') {
    const span = await spanOf(userId, event);
    return syncMessage(
      event.service,
      firstSyncWords(event.service, event.episodes, span),
      stored,
      now,
    );
  }
  if (event.kind === 'sync-back') {
    const since = backSince(event, member.told, now);
    return since === null || member.off.has('syncs')
      ? null
      : syncMessage(
          event.service,
          backWords(event.service, {
            episodes: event.episodes,
            now,
            since,
            zone: member.zone,
          }),
          stored,
          now,
          'syncs',
        );
  }
  return null;
};

/** Everyone who followed since the last look, in one message */
const followersMessage = (
  followers: ReadonlyArray<NewFollower>,
  now: number,
): Message | null => {
  const [first, ...rest] = followers;
  return first
    ? {
        data: {
          kind: 'followers',
          open:
            rest.length > 0
              ? { screen: 'circle' }
              : { screen: 'member', username: first.username },
        },
        expiresAt: now + EVENT_LIFE_MS,
        id: `followers:${now}`,
        thread: 'followers',
        words: followerWords([first, ...rest]),
      }
    : null;
};

/** What a member's events have to say; some have nothing to say any more */
export const eventMessages = async (
  userId: string,
  member: StoredMember,
  events: ReadonlyArray<StoredEvent>,
  now: number,
): Promise<Message[]> => {
  const current = events.filter(({ at }) => now - at < EVENT_LIFE_MS);
  const followerIds = member.off.has('followers')
    ? []
    : current.flatMap(({ event }) =>
        event.kind === 'follower' ? [event.followerId] : [],
      );
  const [followers, others] = await Promise.all([
    Promise.all(
      followerIds.map(async (followerId) =>
        // Unfollowed meanwhile
        (await isFollowing({ targetUserId: userId, userId: followerId }))
          ? readFollower(userId, followerId)
          : null,
      ),
    ),
    Promise.all(
      current.map((stored) => messageOf(userId, member, stored, now)),
    ),
  ]);
  return [
    ...others,
    followersMessage(
      followers.flatMap((follower) => follower ?? []),
      now,
    ),
  ].flatMap((message) => message ?? []);
};
