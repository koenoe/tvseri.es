import type { AppPlexCard } from '@tvseri.es/schemas';

import { passDot, plexLook } from './appState';
import { type CardPill, plexCardPill } from './cardPill';
import { STATUS_TEXT } from './plexCopy';
import { type PlexState, plexStateFrom } from './plexState';

/** The status line, for the app's card and the web's pass alike */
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

/** What a linked Plex's facts are, the pause being the page's own (optimistic) */
export type PlexFacts = Readonly<{
  lastReceivedAt: number | null;
  paused: boolean;
  urlWorks: boolean;
}>;

/**
 * The pass's face under its head (`passes-spec` §1.1): the URL and its
 * steps while nothing arrived, the fix for a refused URL, the switch while
 * paused, the last scrobble while live; null for the head alone
 */
export type PlexZone = 'fix' | 'live' | 'paused' | 'setup' | null;

export type PlexPassView = Readonly<{
  /** A pause before any play looks like waiting (`plexLook`) */
  look: PlexState;
  /** The page's groups (§1.3, §1.7) */
  page: Readonly<{
    /** Pause scrobbling, unless the face has the switch */
    pause: boolean;
    /** The fix (a refused URL), the URL with its steps, or with New URL */
    url: 'fix' | 'new' | 'steps';
  }>;
  /** Where the pause switch is: on the face, on the open page, or neither */
  pause: 'face' | 'page' | null;
  pill: CardPill;
  state: PlexState;
  status: AppPlexCard['status'];
  zone: PlexZone;
}>;

/**
 * Plex's pass on the web, from its facts and whether its page is open: the
 * URL and the fix move to the page while it's open, so the pass is its
 * head alone; the switch stays on the face of a paused pass
 */
export function plexPassView(facts: PlexFacts, open: boolean): PlexPassView {
  const received = facts.lastReceivedAt !== null;
  const state = plexStateFrom(true, facts.paused, received, facts.urlWorks);
  const look = plexLook(state, received);
  const setup = look === 'wait' || look === 'broken';
  const zone: PlexZone = setup
    ? open
      ? null
      : look === 'broken'
        ? 'fix'
        : 'setup'
    : look === 'paused'
      ? 'paused'
      : 'live';
  return {
    look,
    page: {
      pause: zone !== 'paused',
      url: look === 'broken' ? 'fix' : setup ? 'steps' : 'new',
    },
    pause: zone === 'paused' ? 'face' : open ? 'page' : null,
    pill: plexCardPill(look),
    state,
    status: plexStatusOf(state, facts.lastReceivedAt),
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
