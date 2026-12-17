import 'server-only';

import type { AppPlexCard, WebhookStatus } from '@tvseri.es/schemas';

import { APP_NAMES } from '@/components/brand/appNames';
import { appSurface, passDot, plexLook } from '@/lib/connections/appState';
import { plexCardPill } from '@/lib/connections/cardPill';
import { plexCardPlan } from '@/lib/connections/plexCard';
import {
  plexSteps,
  STATUS_TEXT,
  whoChoiceOf,
  whoLine,
} from '@/lib/connections/plexCopy';
import { plexStateOf } from '@/lib/connections/plexState';
import { onlyLabel, PLEX_WORDS } from '@/lib/connections/plexWords';
import { PLEX_APP_COLOURS } from '@/lib/connections/services/app';
import { passColours } from '@/lib/connections/services/lit';
import { TOKEN_MASK, webhookUrlPrefix } from '@/lib/connections/webhookUrl';
import getBaseUrl from '@/lib/getBaseUrl';

import { loadPassReads, type PassReads } from './passReads';

/** Plex's pass reads from its status: its last scrobble and week; null with none */
export const loadPlexReads = (
  status: WebhookStatus | null,
): Promise<PassReads | null> =>
  status?.connected && status.recent.length > 0
    ? loadPassReads(APP_NAMES.plex, PLEX_WORDS.activityHeading, status)
    : Promise.resolve(null);

/**
 * Plex's card for the native app, as the web's `PlexPanel` draws it from
 * `plexCardPlan`: the status line by its state, the surface, pill and steps
 * by its look (a pause before any play looks like waiting), the URL up to
 * its token (never the token), and the words of every control, so the app
 * picks no string itself.
 */
export function plexCardAnswer(
  status: WebhookStatus,
  /** Its last scrobble with the series' poster, and its week (`loadPlexReads`) */
  reads: PassReads | null = null,
): AppPlexCard {
  const { panel } = plexCardPlan(status);
  const state = plexStateOf(status);
  const look = plexLook(state, panel.lastReceivedAt !== null);
  const connected = state !== 'none';
  const hasAccount = panel.account !== null;
  const { create, disconnect, newUrl, pause, url, who } = PLEX_WORDS;
  return {
    actions: connected ? { disconnect, newUrl } : null,
    colours: passColours(PLEX_APP_COLOURS),
    create: connected ? null : create,
    // Once a play arrived: Plex's live pass
    lastWatched:
      look === 'on' || look === 'paused' ? (reads?.lastWatched ?? null) : null,
    name: APP_NAMES.plex,
    options: connected
      ? {
          pause: { ...pause, on: panel.paused },
          who: {
            all: who.everyone,
            choice: whoChoiceOf(panel.onlyAccountId),
            lines: {
              all: whoLine('all', hasAccount),
              me: whoLine('me', hasAccount),
            },
            me: {
              accountId: panel.account?.id ?? null,
              label: onlyLabel(panel.account),
            },
            title: who.title,
          },
        }
      : null,
    // Only Connected: a refused URL's status line says it
    pill: look === 'broken' ? null : plexCardPill(look),
    state,
    status: {
      after: null,
      at: state === 'on' ? panel.lastReceivedAt : null,
      dot: passDot(state, { need: state === 'broken', running: false }),
      strong: state === 'on',
      text: STATUS_TEXT[state],
    },
    // Setting up, or the waiting steps under the URL (`PlexPanel`)
    steps: !connected
      ? [...plexSteps(false)]
      : look === 'wait' || look === 'broken'
        ? [...plexSteps(true)]
        : [],
    surface: appSurface(look),
    url: connected
      ? {
          mask: TOKEN_MASK,
          prefix: webhookUrlPrefix(getBaseUrl(), 'plex'),
          words: url,
        }
      : null,
    week: look === 'on' ? (reads?.week ?? null) : null,
  };
}
