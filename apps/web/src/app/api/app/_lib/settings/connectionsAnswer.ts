import 'server-only';

import {
  type AppConnectedApps,
  type AppConnectionCard,
  type AppConnectionLinkReply,
  type AppLinkCode,
  AppSinceScopeSchema,
  CONNECTION_SIGN_IN,
  type ConnectionService,
  type ConnectionStatus,
  canSyncNow,
  isManualSync,
  manualSyncAgainAt,
} from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, generateTmdbImageUrl } from '@tvseri.es/utils';
import * as v from 'valibot';

import { APP_NAMES } from '@/components/brand/appNames';
import { appNeedingYou } from '@/lib/connections/appNeedingYou';
import { serviceCardPill } from '@/lib/connections/cardPill';
import {
  connectedAppsSummary,
  connectedAppsText,
  type ServiceStatuses,
} from '@/lib/connections/connectedAppsLine';
import { SERVICE_COPY, type ServiceCopy } from '@/lib/connections/serviceCopy';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import {
  serviceStateFrom,
  serviceStatusText,
} from '@/lib/connections/serviceState';
import { isSyncing, syncLine } from '@/lib/connections/serviceSync';
import { sinceScope } from '@/lib/connections/syncScope';
import { syncStopped } from '@/lib/connections/syncState';
import { linkFailureText } from '@/lib/extension/extension';

/**
 * Connected apps for the native app: the same reads and the same rules as
 * the web's page (`ServiceCards`, each `ServicePanel`), decided here once and
 * handed over worded. The app adds what only it knows: a code on its way
 * (its Connect opens the sign-in itself) and every moment, on its own clock.
 */

const LEDE = 'Your streaming services mark episodes watched here.';

/** The pill's words, as the card's id */
const PILL: Readonly<Record<string, AppConnectionCard['pill']>> = {
  Connected: 'connected',
  'Needs you': 'needs-you',
  'Sync stopped': 'sync-stopped',
};

/**
 * Where a linked service stands for the app: the web's `serviceStateFrom`
 * with no code pending and an extension always there. Never `checking` or
 * `unavailable`: the app can connect every service.
 */
const stateOf = (status: ConnectionStatus): AppConnectionCard['state'] => {
  const state = serviceStateFrom(status, false, 'present');
  return state === 'signed-out' || state === 'on' || state === 'wait'
    ? state
    : 'none';
};

/** One service's card: its status, what the web's card derives from it, and its copy */
const cardOf = (
  service: ConnectionService,
  loaded: ConnectionStatus,
  role: string | undefined,
): AppConnectionCard => {
  const copy = SERVICE_COPY[service];
  // The app has no extension: a sign-out's line says to connect again here
  const words: ServiceCopy = {
    ...copy,
    copy: {
      ...copy.copy,
      syncFailed: {
        ...copy.copy.syncFailed,
        'signed-out': copy.app.signedOutSync,
      },
    },
  };
  const state = stateOf(loaded);
  const stopped = syncStopped(loaded.sync);
  // White only while it syncs as it should
  const live = state === 'on';
  const syncNow =
    loaded.connected && canSyncNow(role, loaded.lastSyncedAt, service);
  // A first sync not yet started: How far back is asked before Sync now
  const asksScope =
    syncNow && loaded.lastSyncedAt === null && loaded.sync === null;
  return {
    againAt: isManualSync(service)
      ? manualSyncAgainAt(loaded.lastSyncedAt)
      : null,
    asksScope,
    connected: loaded.connected,
    // `ServiceStatusLine`: a plain ring unless live (the brand's dot) or waiting
    dot: live ? 'receiving' : state === 'wait' ? 'wait' : 'none',
    everything: copy.copy.everything ?? null,
    id: service,
    lastSyncedAt: loaded.lastSyncedAt,
    latest: loaded.latest,
    logo: generateTmdbImageUrl(CONNECTION_PROVIDERS[service].logoPath, 'w154'),
    manualSync: isManualSync(service),
    name: APP_NAMES[service],
    pill: PILL[serviceCardPill(state, loaded.sync)?.word ?? ''] ?? null,
    profileName: loaded.profileName,
    profileTitle: copy.copy.profileTitle,
    reconnect: copy.app.reconnect,
    resumeFrom: loaded.resumeFrom ?? null,
    // How far back's quick days and lines, as the web's page asks them; the
    // app finds each day on its own clock
    // Parsed as it is handed over: a definition the card can't carry fails here, not in the app
    scope: asksScope
      ? v.parse(AppSinceScopeSchema, sinceScope(loaded.resumeFrom ?? null))
      : null,
    site: CONNECTION_SIGN_IN[service].site,
    state,
    statusAt: live ? loaded.lastSyncedAt : null,
    statusStrong: live && !stopped,
    statusText: serviceStatusText(copy, state, loaded.profileName, stopped),
    steps: [...copy.app.steps],
    stopped,
    sync: loaded.sync
      ? {
          requestedAt: loaded.sync.requestedAt,
          syncing: isSyncing(loaded.sync),
        }
      : null,
    // Signed out, the reconnect block above the row says it (`reconnecting`).
    // Only the count and its words go on: the web's list key stays there
    syncLine: toSyncLine(
      syncLine(
        words,
        loaded.sync,
        state === 'signed-out',
        loaded.unresolvedCount,
      ),
    ),
    syncNow,
    toReview: loaded.unresolvedCount + (loaded.sync?.unresolvedOverflow ?? 0),
    total: loaded.total,
  };
};

/** The web's sync line without its React list keys */
const toSyncLine = ({
  counts,
  lead,
}: ReturnType<typeof syncLine>): AppConnectionCard['syncLine'] => ({
  counts: counts.map(({ count, words }) => ({ count, words })),
  lead,
});

/**
 * The page's answer. A status that didn't load fails it (never a card
 * claiming "Not connected"): the app keeps what it drew and asks again.
 */
export async function connectionsAnswer(
  role: string | undefined,
  /** The member's services (Your services), in their order */
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  statuses: ServiceStatuses,
): Promise<AppConnectedApps> {
  const { more, order } = serviceOrder(statuses, providers);
  const cards = order.map((service) => {
    const status = statuses[service];
    if (!status) {
      throw new Error(`${service} status unavailable`);
    }
    return cardOf(service, status, role);
  });
  // The app has no media server yet: the services alone make the summary
  const summary = connectedAppsText(connectedAppsSummary(null, statuses));
  // The card that opens on arrival when no link asked for one, as the web's
  // page opens it
  const needingYou = appNeedingYou(statuses);
  return {
    lede: LEDE,
    more,
    needingYou: needingYou === '' ? null : needingYou,
    services: cards,
    summary,
  };
}

/** What the app says when the page had no session to read: its own words, the service named (the web's popup says them its way, `linkFailureText`) */
export const storageReadFailed = (
  service: ConnectionService,
): NonNullable<AppLinkCode['signIn']['storage']>['read']['failed'] => {
  const name = APP_NAMES[service];
  return {
    'no-profile': `Choose a ${name} profile first.`,
    'signed-out': `${name} signed you out. Sign in again.`,
    'test-read-failed': `${name} couldn’t be reached. Try again.`,
  };
};

/**
 * A link refused: the reply's `ok: false` side. One object rather than a
 * union, so this is the same fields with their refusal's.
 */
type Refusal = Omit<AppConnectionLinkReply, 'notice' | 'ok' | 'reason'> &
  Readonly<{
    notice: string;
    ok: false;
    reason: NonNullable<AppConnectionLinkReply['reason']>;
  }>;

/**
 * Why a link failed, in the app's words: the popup's where it names neither
 * the extension nor a browser, the app's own where it does. The app also
 * says these itself when it found no session to send.
 */
export function linkRefusal(
  service: ConnectionService,
  reason: Refusal['reason'],
): Refusal {
  const popup = linkFailureText({
    name: APP_NAMES[service],
    site: CONNECTION_SIGN_IN[service].site,
  });
  return {
    notice:
      reason === 'bad-code'
        ? 'The link ran out. Press Connect again to start over.'
        : reason === 'signed-out'
          ? `${APP_NAMES[service]} didn’t accept this sign-in. Finish signing in on ${CONNECTION_SIGN_IN[service].site}, then try again.`
          : popup[reason],
    ok: false,
    profile: null,
    reason,
  };
}
