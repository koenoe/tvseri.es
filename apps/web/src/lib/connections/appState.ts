import type { ActionError } from '@/lib/actions/result';
import { OUTDATED_MESSAGE } from '@/lib/actions/saveFailed';

import type { PlexState } from './plexState';

/**
 * Plex's five plus `unavailable`, for an app this browser can't connect
 * (dimmed, no brand edge). Colour means data is flowing: only `on` and `paused`
 * get the brand-tinted panel and the filled pill.
 */
export type AppState = PlexState | 'unavailable';

export type StatusDot = 'dash' | 'none' | 'paused' | 'receiving' | 'wait';

/** Each look's dot, `passDot`'s table: no client reads it on its own */
const STATE_DOT: Readonly<Record<AppState, StatusDot>> = {
  broken: 'none',
  none: 'none',
  on: 'receiving',
  paused: 'paused',
  unavailable: 'dash',
  wait: 'wait',
};

/** A pass's dot in the app: the web's, plus a run under way and a fault */
export type PassDot = StatusDot | 'need' | 'running';

/**
 * The one rule for a pass's dot in the app (`passes-spec` §5): a pass that
 * needs the member (signed out, a refused Plex URL) says so first, then a
 * run under way pulses; the rest is the web's dot for its look.
 */
export const passDot = (
  look: AppState,
  { need, running }: Readonly<{ need: boolean; running: boolean }>,
): PassDot => (need ? 'need' : running ? 'running' : STATE_DOT[look]);

/** The tinted panel, the filled pill: something has arrived. */
export const isLive = (state: AppState): boolean =>
  state === 'on' || state === 'paused';

/**
 * Plex's look (surface, pill, the placeholder's hint) from its state: a
 * pause before the first scrobble looks like waiting, since nothing has
 * arrived to colour the card. Its status line still says Paused.
 */
export const plexLook = (state: PlexState, received: boolean): PlexState =>
  state === 'paused' && !received ? 'wait' : state;

/** A card's surface, and its state pill's look */
export type AppSurface = 'available' | 'connected' | 'unavailable';

export const appSurface = (state: AppState): AppSurface => {
  if (state === 'unavailable') {
    return 'unavailable';
  }
  return isLive(state) ? 'connected' : 'available';
};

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
