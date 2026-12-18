import type { AppPlexCard } from '@tvseri.es/schemas';

import { passDot, plexLook } from './appState';
import type { HeadStatus } from './passView';
import { STATUS_TEXT } from './plexCopy';
import { type PlexState, plexStateFrom } from './plexState';
import { PLEX_WORDS } from './plexWords';

/** Its status in Your services' row, which has room for more than the pass's head */
export const plexStatusOf = (
  state: PlexState,
  lastReceivedAt: number | null,
): AppPlexCard['status'] => ({
  after: null,
  at: state === 'on' ? lastReceivedAt : null,
  dot: passDot(state, { need: state === 'broken', running: false }),
  strong: state === 'on',
  text: STATUS_TEXT[state],
});

/** The line under its pass's name, the web's and the app's (`serviceHeadOf`) */
export const plexHeadOf = (
  state: PlexState,
  lastReceivedAt: number | null,
): AppPlexCard['status'] => ({
  ...plexStatusOf(state, lastReceivedAt),
  text: PLEX_WORDS.head[state],
});

/** What a linked Plex's facts are, the pause being the page's own (optimistic) */
export type PlexFacts = Readonly<{
  lastReceivedAt: number | null;
  paused: boolean;
  urlWorks: boolean;
}>;

/**
 * The pass's face under its head: the URL and its steps while nothing
 * arrived, the fix for a refused URL, the last scrobble and the week while
 * live or paused
 */
export type PlexZone = 'fix' | 'live' | 'setup';

export type PlexPassView = Readonly<{
  /** A pause before any play looks like waiting (`plexLook`) */
  look: PlexState;
  /** Its blocks: none but Disconnect while its face still sets it up */
  settled: boolean;
  state: PlexState;
  status: HeadStatus;
  zone: PlexZone;
}>;

/** Plex's pass on the web, from its facts; opened it is the same pass */
export function plexPassView(facts: PlexFacts): PlexPassView {
  const received = facts.lastReceivedAt !== null;
  const state = plexStateFrom(true, facts.paused, received, facts.urlWorks);
  const look = plexLook(state, received);
  const settled = look !== 'wait' && look !== 'broken';
  const zone: PlexZone = settled ? 'live' : look === 'broken' ? 'fix' : 'setup';
  return {
    look,
    settled,
    state,
    status: plexHeadOf(state, facts.lastReceivedAt),
    zone,
  };
}

/** Plex's card while linked: its URL, options and actions are there */
export type LinkedPlexCard = AppPlexCard &
  Readonly<{
    actions: NonNullable<AppPlexCard['actions']>;
    options: NonNullable<AppPlexCard['options']>;
    url: NonNullable<AppPlexCard['url']>;
  }>;

export const isLinkedPlexCard = (card: AppPlexCard): card is LinkedPlexCard =>
  card.actions !== null && card.options !== null && card.url !== null;
