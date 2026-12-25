import type { ConnectionService } from '@tvseri.es/schemas';
import { APP_NAMES, DAY_MS, plural } from '@tvseri.es/utils';

import { listOf, type Words } from './words';

/** Why a sync stopped that only the member can start again */
export type StoppedReason = 'profile-changed' | 'signed-out';

const namesOf = (services: ReadonlyArray<ConnectionService>) =>
  listOf(services.map((service) => APP_NAMES[service]));

/** The morning it happened, 3 days on, and 2 weeks on: after that it is quiet */
export const stoppedWords = (
  services: ReadonlyArray<ConnectionService>,
  {
    days,
    reason,
    time,
  }: Readonly<{ days: number; reason: StoppedReason; time: number }>,
): Words => {
  const names = namesOf(services);
  if (time === 2) {
    return {
      body: 'Sign in again and we’ll fill in what you missed.',
      title: `${plural(days, 'day')} without ${names}`,
    };
  }
  if (time > 2) {
    return {
      body: 'This is the last reminder. You’ll find it in Connected apps.',
      title: `${names} ${services.length > 1 ? 'are' : 'is'} still off`,
    };
  }
  return reason === 'signed-out'
    ? {
        body: 'What you watch there isn’t counted until you sign in again.',
        title: `${names} signed you out`,
      }
    : {
        body: 'It’s on another profile than the one you connected.',
        title: `${names} stopped`,
      };
};

/** "Netflix is in": what its first sync brought */
export const firstSyncWords = (
  service: ConnectionService,
  episodes: number,
  /** The series watched longest ago and last */
  span: Readonly<{ first: string; last: string }> | null,
): Words => ({
  body:
    episodes === 0
      ? 'Everything you watched there was here already.'
      : !span
        ? `${plural(episodes, 'episode')}.`
        : span.first === span.last
          ? `${plural(episodes, 'episode')} of ${span.last}.`
          : `${plural(episodes, 'episode')}, from ${span.first} to ${span.last}.`,
  title: `${APP_NAMES[service]} is in`,
});

const WEEK_MS = 7 * DAY_MS;

/** "since Monday", "since December 4", on the member's clock */
const sinceWords = (since: number, now: number, zone: string) =>
  `since ${new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    ...(now - since < WEEK_MS
      ? { weekday: 'long' }
      : { day: 'numeric', month: 'long' }),
  }).format(since)}`;

/** "Netflix is back": what came in once it ran again */
export const backWords = (
  service: ConnectionService,
  {
    episodes,
    now,
    since,
    zone,
  }: Readonly<{ episodes: number; now: number; since: number; zone: string }>,
): Words => ({
  body:
    episodes === 0
      ? 'You didn’t miss anything.'
      : `${plural(episodes, 'episode')} filled in ${sinceWords(since, now, zone)}.`,
  title: `${APP_NAMES[service]} is back`,
});
