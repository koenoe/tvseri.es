import type { ActionResult } from './result';

/**
 * A core's answer when the session is valid but its profile (`GET /me`)
 * couldn't be read: each adapter says why in its own terms (an action:
 * signed out or an outage, `missingUser`)
 */
export type NoProfile = Readonly<{ ok: false; error: 'no-profile' }>;

export const noProfile: NoProfile = { error: 'no-profile', ok: false };

export const isNoProfile = <R extends ActionResult<unknown, string>>(
  result: R | NoProfile,
): result is NoProfile => !result.ok && result.error === 'no-profile';
