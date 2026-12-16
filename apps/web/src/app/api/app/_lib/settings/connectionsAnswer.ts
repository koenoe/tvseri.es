import 'server-only';

import {
  type AppConnectedApps,
  type AppConnectionCard,
  type AppConnectionLinkReply,
  CONNECTION_SERVICES,
  CONNECTION_SIGN_IN,
  type ConnectionLinkReply,
  type ConnectionService,
  type ConnectionSummary,
  canSyncNow,
} from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, generateTmdbImageUrl } from '@tvseri.es/utils';
import { appNeedingYou } from '@/lib/connections/appNeedingYou';
import { serviceCardPill } from '@/lib/connections/cardPill';
import {
  connectedAppsSummary,
  connectedAppsText,
  type ServiceStatuses,
} from '@/lib/connections/connectedAppsLine';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import {
  serviceStateFrom,
  serviceStatusText,
} from '@/lib/connections/serviceState';
import { syncLine } from '@/lib/connections/serviceSync';
import { connectedService } from '@/lib/connections/services';
import { appService } from '@/lib/connections/services/app';
import { SINCE_LINES, sinceDefinitions } from '@/lib/connections/syncScope';
import { isSyncing, syncStopped } from '@/lib/connections/syncState';
import { linkFailureText } from '@/lib/extension/extension';

/**
 * Connected apps for the native app: the web page's rules (`ServiceCards`,
 * each `ServicePanel`), decided here and handed over worded. Read from the
 * API's one list of the viewer's links (`GET /me/connections`), not a status
 * per service: the closed cards need nothing more.
 */

const LEDE = 'Your streaming services mark episodes watched here.';

const WORDS: AppConnectedApps['words'] = {
  disconnect: {
    confirm: 'Disconnect',
    label: 'Disconnect',
    message:
      'Your synced episodes stay. The sync stops until you connect again.',
  },
  done: 'Done',
  more: 'More you can connect',
  unreachable: 'Couldn’t reach tvseri.es. Check your connection and try again.',
};

const SYNC_TITLE = 'Sync';
const SYNC_NOW = 'Sync now';

/**
 * How far back (`ServiceScopeRow`, `SinceDialog`), for a first sync still
 * to start: the page's own table, with the words around it
 */
const scopeOf = (
  name: string,
  summary: ConnectionSummary,
  everything: string | undefined,
): NonNullable<AppConnectionCard['scope']> => {
  const resumeFrom = summary.resumeFrom ?? null;
  const { choices, first } = sinceDefinitions(resumeFrom);
  return {
    choices: choices.map(({ back, key, label }) => ({ back, id: key, label })),
    everything: everything ?? null,
    first,
    lines: SINCE_LINES,
    resumeFrom,
    total: summary.total ?? null,
    words: {
      change: 'Sync since {day}, change day',
      everything: 'Everything',
      picker: {
        from: 'From',
        message: `Your ${name} history from this day on.`,
        title: 'Sync since',
      },
      since: 'Since',
      title: 'How far back',
    },
  };
};

/** A linked service's facts, from its summary; none when it isn't linked */
const factsOf = (summary: ConnectionSummary | undefined) =>
  summary
    ? {
        connected: true,
        lastSyncedAt: summary.lastSyncedAt,
        profileName: summary.profileName,
        status: summary.status,
        sync: summary.sync,
      }
    : null;

type Facts = NonNullable<ReturnType<typeof factsOf>>;

/** Where a service stands for the app: no code pending, no extension to wait for */
const stateOf = (facts: Facts | null): AppConnectionCard['state'] => {
  const state = serviceStateFrom(facts, false, 'present');
  return state === 'signed-out' || state === 'on' || state === 'wait'
    ? state
    : 'none';
};

const cardOf = (
  id: ConnectionService,
  summary: ConnectionSummary | undefined,
  role: string | undefined,
): AppConnectionCard => {
  const service = connectedService(id);
  const { app, colours } = appService(id);
  const facts = factsOf(summary);
  const state = stateOf(facts);
  const stopped = syncStopped(facts?.sync ?? null);
  const pill = serviceCardPill(state, facts?.sync ?? null);
  const profileName = summary?.profileName ?? null;
  const { profileTitle } = service.copy;
  const signIn = appSignIn(id);
  // Disney+: the app can't sign in to it. Its card says the extension
  // connects it, as the web's in a browser without the extension; a link
  // the extension made shows as any other, with Disconnect
  const extensionOnly = signIn === null;
  const unavailable = extensionOnly && state === 'none';
  // The web's `serviceCardPlan`: the API says who may (`canSyncNow`); a
  // service the app can't sign in to syncs through the extension, and a
  // link signed out has Connect again instead
  const syncNow =
    summary !== undefined &&
    !extensionOnly &&
    state !== 'signed-out' &&
    canSyncNow(role, summary.lastSyncedAt, id);
  // Only a first sync not yet started asks how far back
  const asks =
    syncNow && summary.lastSyncedAt === null && summary.sync === null;
  const sync = summary?.sync ?? null;
  const line = summary
    ? syncLine(
        service,
        sync,
        state === 'signed-out',
        summary.unresolvedCount + (sync?.unresolvedOverflow ?? 0),
      )
    : null;
  return {
    colours,
    // Only where the app can sign in: no sign-in, no Connect
    connect:
      signIn === null
        ? null
        : state === 'none'
          ? 'Connect'
          : state === 'signed-out'
            ? 'Connect again'
            : null,
    id,
    logo: generateTmdbImageUrl(CONNECTION_PROVIDERS[id].logoPath, 'w154'),
    name: service.name,
    note: unavailable ? service.copy.unavailable : null,
    pill: unavailable ? serviceCardPill('unavailable', null) : pill,
    profile:
      profileTitle && profileName
        ? { name: profileName, title: profileTitle }
        : null,
    reconnect:
      state !== 'signed-out'
        ? null
        : extensionOnly
          ? service.copy.syncFailed['signed-out']
          : app.reconnect,
    scope: asks
      ? scopeOf(service.name, summary, service.copy.everything)
      : null,
    // While there's a Connect to press
    signIn: state === 'none' || state === 'signed-out' ? signIn : null,
    state,
    status: {
      // `on`'s words end where the last sync's moment goes
      at: state === 'on' ? (facts?.lastSyncedAt ?? null) : null,
      strong: state === 'on' && !stopped,
      text: serviceStatusText(service, state, profileName, stopped),
    },
    steps: state === 'none' && !extensionOnly ? [...app.steps] : [],
    sync: line && {
      counts: line.counts.map(({ count, key, words }) => ({
        count,
        key,
        words,
      })),
      lead: line.lead,
      running: sync && isSyncing(sync) ? sync.requestedAt : null,
      title: SYNC_TITLE,
    },
    syncNow: syncNow ? SYNC_NOW : null,
  };
};

/** The page's answer, from the member's services and their links */
export function connectionsAnswer(
  /** The member's services (Your services), in their order */
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  summaries: ReadonlyArray<ConnectionSummary>,
  /** The viewer's role: who may Sync now is `canSyncNow`'s call */
  role?: string,
): AppConnectedApps {
  const linked = new Map(summaries.map((one) => [one.service, one]));
  const statuses: ServiceStatuses = Object.fromEntries(
    CONNECTION_SERVICES.map((id) => [id, factsOf(linked.get(id))]),
  );
  const { more, order } = serviceOrder(statuses, providers);
  const opens = appNeedingYou(statuses);
  const summary = connectedAppsSummary(null, statuses);
  return {
    cards: order.map((id) => cardOf(id, linked.get(id), role)),
    lede: LEDE,
    more,
    opens: opens === '' || opens === 'plex' ? null : opens,
    summary: summary.kind === 'none' ? null : connectedAppsText(summary),
    words: WORDS,
  };
}

/**
 * The web view's user agent on a service's sign-in page: desktop Safari's,
 * so each service serves the site the extension reads from Chrome on a
 * computer, and the sync, which reads as the linking browser, reads the
 * pages the server's readers know.
 */
const SIGN_IN_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15';

/** What the app's sign-in for a service needs: its page, its session's cookie, its browser and its words */
type AppSignIn = NonNullable<AppConnectionCard['signIn']>;

/**
 * A service's sign-in in the app; null for one it can't read yet (a
 * storage sign-in, Disney+), which the app neither connects nor links
 */
export function appSignIn(service: ConnectionService): AppSignIn | null {
  const { cookieDomain, sessionCookie, url } = CONNECTION_SIGN_IN[service];
  if (!cookieDomain || !sessionCookie) {
    return null;
  }
  const { copy, name } = connectedService(service);
  return {
    cookieDomain,
    sessionCookie,
    url,
    userAgent: SIGN_IN_USER_AGENT,
    words: {
      hint:
        copy.profileTitle !== null
          ? `Sign in to ${name} and switch to your profile, then press Done.`
          : `Sign in to ${name}, then press Done.`,
      linking: `Connecting ${name}…`,
      notSignedIn: `You’re not signed in to ${name} yet. Sign in, then press Done.`,
      title: `Connect ${name}`,
    },
  };
}

type Refusal = Extract<ConnectionLinkReply, Readonly<{ ok: false }>>['reason'];

/**
 * A link refused, in the app's words: the extension popup's where they name
 * neither the extension nor a browser, the app's own where they would
 */
export function linkRefusal(
  service: ConnectionService,
  reason: Refusal,
): AppConnectionLinkReply {
  const { name } = connectedService(service);
  const { site } = CONNECTION_SIGN_IN[service];
  const notice =
    reason === 'signed-out'
      ? `${name} didn’t accept this sign-in. Finish signing in on ${site}, then press Done.`
      : linkFailureText({ name, site })[reason];
  return { notice, ok: false, profile: null };
}
