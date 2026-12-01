import type { ActionError } from '@/lib/actions/result';
import { OUTDATED_MESSAGE } from '@/lib/actions/saveFailed';

import type { PlexState } from '../../_lib/plexState';

/**
 * Every app row's states: Plex's five (not connected, waiting for the
 * first data, receiving, paused, broken) plus `unavailable`, for an app this
 * browser can't connect (a greyed tile). Colour means data is flowing: only
 * `on` and `paused` tint the open row.
 */
export type AppState = PlexState | 'unavailable';

/** The mark before the status line's text. */
export type StatusDot = 'dash' | 'none' | 'paused' | 'receiving' | 'wait';

export const STATE_DOT: Readonly<Record<AppState, StatusDot>> = {
  broken: 'none',
  none: 'none',
  on: 'receiving',
  paused: 'paused',
  unavailable: 'dash',
  wait: 'wait',
};

/** The open row's tint: something has arrived. */
export const isLive = (state: AppState): boolean =>
  state === 'on' || state === 'paused';

/**
 * Plex's look (its tint, the placeholder's hint) from its state: a
 * pause before the first scrobble looks like waiting, since nothing has
 * arrived to colour the row. Its status line still says Paused.
 */
export const plexLook = (state: PlexState, received: boolean): PlexState =>
  state === 'paused' && !received ? 'wait' : state;

/** What a failed write on an app's card says (never the API's own text). */
export const appErrorText = (
  app: string,
): Readonly<Record<ActionError, string>> => ({
  failed: 'That didn’t save. Try again.',
  invalid: `${app} doesn’t allow that right now.`,
  'not-found': `${app} isn’t connected any more.`,
  outdated: OUTDATED_MESSAGE,
  unauthenticated: 'Sign in again to change this.',
});
