import type { ConnectionSummary, WatchSource } from '@tvseri.es/schemas';
import { minutesFor } from '@tvseri.es/utils';

import { listConnectionSummaries } from '@/lib/db/connections';
import {
  moveNextAt,
  readMember,
  removeDevice,
  type StoredMember,
  takeEvent,
  takeSlot,
  turnOff,
} from '@/lib/db/notifications';
import { getSeriesRuntimes } from '@/lib/seriesRuntimes';
import { orLeaveOut } from '@/utils/orLeaveOut';

import { eventMessages } from './eventMessages';
import {
  badgeOf,
  leadsWithComplete,
  type Member,
  type Message,
  planEvening,
  planMorning,
} from './plan';
import { readNotifyShows } from './readShows';
import type { Sender } from './sender';
import { isAwake, lastSlot, nextSlot, type Slot } from './slots';
import { syncStateOf } from './syncState';

const MINUTE_MS = 60_000;
/** A run that died is taken over after this */
const LEASE_MS = 5 * MINUTE_MS;
/** A 9:00 or 18:00 the clock missed by more is over */
const SLOT_LIFE_MS = 180 * MINUTE_MS;

const planSlot = async (
  userId: string,
  { off, since, told, zone }: StoredMember,
  slot: Slot,
  connections: ReadonlyArray<ConnectionSummary>,
) => {
  const { favourites, shows } = await readNotifyShows(userId, slot.at);
  const member: Member = { off, shows, since, told, zone };
  if (slot.kind === 'morning') {
    return planMorning(
      {
        ...member,
        favourites,
        linkedAt: new Map(
          connections.map(({ linkedAt, service }) => [
            `${service}-sync` satisfies WatchSource,
            linkedAt ?? 0,
          ]),
        ),
        syncs: connections.map(syncStateOf),
      },
      slot,
    );
  }
  const complete = leadsWithComplete(member, slot);
  const runtimes =
    complete &&
    (await orLeaveOut('Notify: runtimes', () =>
      getSeriesRuntimes([complete.facts]),
    ));
  return planEvening(
    member,
    slot,
    complete && runtimes
      ? minutesFor(
          complete.left,
          runtimes.get(complete.facts.id),
          complete.facts.episodeRuntime,
        )
      : null,
  );
};

/**
 * One look at a member whose moment has come: what happened to them, then
 * their 9:00 or 18:00. Each thing is marked as told before it goes out, so a
 * run that dies halfway loses a message rather than sends it twice; one that
 * fails before that is tried again after the lease.
 */
export const serveMember = async (
  { nextAt, userId }: Readonly<{ nextAt: string; userId: string }>,
  now: number,
  sender: Sender,
): Promise<number> => {
  const lease = now + LEASE_MS;
  if (!(await moveNextAt(userId, nextAt, lease))) {
    return 0;
  }
  const leased = new Date(lease).toISOString();
  const member = await readMember(userId, now);
  if (member.devices.length === 0) {
    await turnOff(userId, leased);
    return 0;
  }

  const events = isAwake(now, member.zone) ? member.events : [];
  const slot = lastSlot(now, member.zone);
  const isDue = slot.at > member.servedAt && now - slot.at < SLOT_LIFE_MS;
  const messages: Message[] = [];
  let badge: number | undefined;
  if (events.length > 0 || isDue) {
    const connections = await listConnectionSummaries(userId);
    badge = badgeOf(connections.map(syncStateOf), member.off);
    // Everything is read before anything is marked, so a read that fails
    // costs five minutes, not a message
    const [happened, plan] = await Promise.all([
      eventMessages(userId, member, events, now),
      isDue ? planSlot(userId, member, slot, connections) : null,
    ]);
    const taken = await Promise.all(
      events.map(({ sk }) => takeEvent(userId, sk, now)),
    );
    if (taken.every(Boolean)) {
      messages.push(...happened);
    }
    if (plan && (await takeSlot(userId, slot.at, plan.told))) {
      messages.push(...plan.messages);
    }
  }

  const sent = await Promise.all(
    messages.flatMap((message) =>
      member.devices.map(async (device) => {
        const outcome = await sender.send(device, message, badge);
        if (outcome === 'gone') {
          await removeDevice(userId, device.token);
        }
        return outcome === 'sent';
      }),
    ),
  );
  // False when something happened meanwhile: due again already
  await moveNextAt(userId, leased, nextSlot(now, member.zone).at);
  return sent.filter(Boolean).length;
};
