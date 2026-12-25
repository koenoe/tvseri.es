import { createLimiter } from '@tvseri.es/utils';

import { dueMembers } from '@/lib/db/notifications';

import type { Sender } from './sender';
import { serveMember } from './serve';

/** Members looked at side by side: each reads its series and may ask TMDB */
const CONCURRENCY = 5;

/**
 * One minute of the clock: every member whose moment has come. One who fails
 * is tried again in five minutes and holds up nobody.
 */
export const runClock = async (
  now: number,
  sender: Sender,
  /** False when no new member is started: the next minute takes them */
  hasTime: () => boolean,
) => {
  const due = await dueMembers(now);
  const limit = createLimiter(CONCURRENCY);
  const results = await Promise.allSettled(
    due.map((member) =>
      limit(async () => (hasTime() ? serveMember(member, now, sender) : 0)),
    ),
  );
  return {
    due: due.length,
    failed: results.flatMap((result) =>
      result.status === 'rejected' ? [result.reason] : [],
    ),
    sent: results.reduce(
      (sum, result) => sum + (result.status === 'fulfilled' ? result.value : 0),
      0,
    ),
  };
};
