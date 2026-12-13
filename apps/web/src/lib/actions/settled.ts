import { unstable_isUnrecognizedActionError } from 'next/navigation';

import type { ActionResult } from './result';

const THREW = { error: 'failed', ok: false } as const;
const OUTDATED = { error: 'outdated', ok: false } as const;

/**
 * A server action's result, with a throw as a failed result: every caller
 * rolls back and says so instead of leaving its optimistic change in place.
 * A tab older than the site (a deployment since it loaded, past Skew
 * Protection's window) is `outdated`: trying again can't help, a reload can.
 */
export const settled = <R extends ActionResult<unknown, string>>(
  send: () => Promise<R>,
): Promise<R | typeof THREW | typeof OUTDATED> => {
  let sent: Promise<R>;
  // A send that throws before its first await counts too: a sync throw would
  // otherwise reject a caller's chain and every later send would never run
  try {
    sent = send();
  } catch (error) {
    sent = Promise.reject(error);
  }
  return sent.catch((error: unknown) =>
    unstable_isUnrecognizedActionError(error) ? OUTDATED : THREW,
  );
};
