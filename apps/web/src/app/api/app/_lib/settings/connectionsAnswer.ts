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
  isManualSync,
  type WebhookStatus,
} from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, generateTmdbImageUrl } from '@tvseri.es/utils';
import { appNeedingYou } from '@/lib/connections/appNeedingYou';
import { appSurface, passDot } from '@/lib/connections/appState';
import { serviceCardPill } from '@/lib/connections/cardPill';
import {
  CONNECT_AGAIN,
  connectLabel,
  disconnectWords,
  MANUAL_SYNC_PILL,
  profileLine,
} from '@/lib/connections/cardWords';
import {
  connectedAppsMoment,
  connectedAppsSummary,
  connectedAppsText,
  type ServiceStatuses,
} from '@/lib/connections/connectedAppsLine';
import {
  CONNECTIONS_COPY,
  CONNECTIONS_LEDE,
  ORDER_HINT_COPY,
} from '@/lib/connections/copy';
import { HOW_IT_WORKS_APP } from '@/lib/connections/howItWorks';
import { PLEX_WORDS } from '@/lib/connections/plexWords';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import {
  factsOf,
  serviceLook,
  serviceStateFrom,
  serviceStatusText,
} from '@/lib/connections/serviceState';
import { syncLine } from '@/lib/connections/serviceSync';
import { connectedService } from '@/lib/connections/services';
import { appService } from '@/lib/connections/services/app';
import { passColours } from '@/lib/connections/services/lit';
import {
  HOW_FAR_BACK,
  SINCE_LINES,
  sinceDefinitions,
  sinceLine,
} from '@/lib/connections/syncScope';
import { isSyncing, syncStopped } from '@/lib/connections/syncState';
import { walletOf } from '@/lib/connections/wallet';
import { linkFailureText } from '@/lib/extension/extension';

import type { PassReads } from './passReads';
import { plexCardAnswer } from './plexAnswer';

/**
 * Connected apps for the native app: the web page's rules (`ServiceCards`,
 * each `ServicePanel`), decided here and handed over worded. Read from the
 * API's one list of the viewer's links (`GET /me/connections`), not a status
 * per service: the closed cards need nothing more.
 */

/** The cards' own words, in Settings and the welcome alike */
export const CARD_WORDS = {
  done: 'Done',
  unreachable: 'Couldn’t reach tvseri.es. Check your connection and try again.',
} as const;

const WORDS: AppConnectedApps['words'] = {
  done: CARD_WORDS.done,
  more: 'More you can connect',
  unreachable: CARD_WORDS.unreachable,
};

/** Plex's group, in Settings and the welcome alike */
export const MEDIA_SERVER_GROUP: AppConnectedApps['groups']['mediaServer'] = {
  note: PLEX_WORDS.note,
  title: CONNECTIONS_COPY.groups.mediaServer,
};

const SYNC_TITLE = 'Sync';
const SYNC_NOW = 'Sync now';

/** A first sync's arrivals on its pass */
const BROUGHT_IN = {
  empty: 'Series it finds land here.',
  title: 'Brought in',
} as const;

/** "Brought in · 3"; no number on a run from before series were counted */
const broughtInTitle = (count: number | null) =>
  count === null ? BROUGHT_IN.title : `${BROUGHT_IN.title} · ${count}`;

/**
 * The pass's status line in the app (`passes-spec` §4.1), where it differs
 * from the web's card: a first sync under way says so, and a steady link
 * leads with its last sync, the profile after the moment. Otherwise the
 * web's words (`serviceStatusText`).
 */
const statusWords = (
  service: ReturnType<typeof connectedService>,
  state: AppConnectionCard['state'],
  facts: Facts | null,
  stopped: boolean,
  firstRunning: boolean,
): Pick<AppConnectionCard['status'], 'after' | 'at' | 'text'> => {
  const profile = facts?.profileName ?? null;
  if (firstRunning) {
    return {
      after: null,
      at: null,
      text: `Syncing your ${service.name} history now…`,
    };
  }
  const at = state === 'on' ? (facts?.lastSyncedAt ?? null) : null;
  if (state === 'on' && !stopped && !isManualSync(service.id)) {
    return { after: profile && ` · ${profile}`, at, text: 'Last sync ' };
  }
  return {
    after: null,
    at,
    text: serviceStatusText(service, state, profile, stopped),
  };
};

const GROUPS: AppConnectedApps['groups'] = {
  mediaServer: MEDIA_SERVER_GROUP,
  streaming: {
    hint: ORDER_HINT_COPY,
    title: CONNECTIONS_COPY.groups.streaming,
  },
};

/**
 * The app's Disconnect offers taking the service out of Your services as a
 * second choice in its question, where the web's confirm has a checkbox
 */
const REMOVE_TOO = 'Disconnect and remove from Your services';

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
      title: HOW_FAR_BACK,
    },
  };
};

type Facts = NonNullable<ReturnType<typeof factsOf>>;

/** Where a service stands for the app: no code pending, no extension to wait for */
const stateOf = (facts: Facts | null): AppConnectionCard['state'] => {
  const state = serviceStateFrom(facts, false, 'present');
  return state === 'signed-out' || state === 'on' || state === 'wait'
    ? state
    : 'none';
};

/**
 * The service as the app's card words it: the web's words, but where a
 * failure sends the member to the extension or the service's site, the
 * app's Connect again instead. Only where the app can sign in: a link the
 * extension made (Disney+) has no Connect again here, so it keeps the web's
 */
const appWorded = (id: ConnectionService, signs: boolean) => {
  const service = connectedService(id);
  if (!signs) {
    return service;
  }
  const { app } = appService(id);
  return {
    ...service,
    copy: {
      ...service.copy,
      syncFailed: { ...service.copy.syncFailed, ...app.syncFailed },
    },
  };
};

export const cardOf = (
  id: ConnectionService,
  summary: ConnectionSummary | undefined,
  role: string | undefined,
  /** Its status's reads, where it is linked and they answered */
  reads?: PassReads | null,
  /** Its remembered Not this series titles */
  notThisShow = 0,
): AppConnectionCard => {
  const signIn = appSignIn(id);
  const service = appWorded(id, signIn !== null);
  const { app, colours } = appService(id);
  const facts = factsOf(summary);
  const state = stateOf(facts);
  const sync = facts?.sync ?? null;
  const stopped = syncStopped(sync);
  // Disney+: the app can't sign in to it. Its card says the extension
  // connects it, as the web's in a browser without the extension; a link
  // the extension made shows as any other, with Disconnect
  const extensionOnly = signIn === null;
  const unavailable = extensionOnly && state === 'none';
  // The web's look: an unavailable card is dimmed, with a bar for its dot
  const look = unavailable ? 'unavailable' : serviceLook(state);
  // A changed profile: only the member can switch back, and in the app that
  // is signing in afresh on the right profile
  const relink =
    state === 'signed-out' || (stopped && sync?.error === 'profile-changed');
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
  // The first sync under way: the pass shows the run and what it brings in
  const firstRunning = state === 'wait' && isSyncing(sync);
  // How far back: the run's while the first sync reads, then the link's for
  // good (read only); none while it is still to be asked
  const firstSince = firstRunning
    ? sync?.since
    : asks
      ? undefined
      : summary?.firstSince;
  const series = sync?.series ?? null;
  const line = facts
    ? syncLine(
        service,
        sync,
        state === 'signed-out',
        (summary?.unresolvedCount ?? 0) + (sync?.unresolvedOverflow ?? 0),
      )
    : null;
  const { profileTitle } = service.copy;
  const disconnect = disconnectWords(service.name);
  // A pass's pill is only Connected or Unavailable: its status line says a fault
  const pill = serviceCardPill(unavailable ? 'unavailable' : state, sync);
  return {
    broughtIn: firstRunning
      ? {
          count: series,
          empty: BROUGHT_IN.empty,
          posters: [...(reads?.posters ?? [])],
          title: broughtInTitle(series),
        }
      : null,
    colours: passColours(colours),
    // Only where the app can sign in: no sign-in, no Connect
    connect:
      signIn === null
        ? null
        : state === 'none'
          ? connectLabel(service.name)
          : relink
            ? CONNECT_AGAIN
            : null,
    disconnect: facts && {
      confirm: disconnect.confirm,
      label: disconnect.label,
      message: disconnect.warning,
      remove: { confirm: REMOVE_TOO, first: state === 'signed-out' },
    },
    fact: isManualSync(id)
      ? { short: MANUAL_SYNC_PILL.short, word: MANUAL_SYNC_PILL.word }
      : null,
    id,
    lastWatched:
      state === 'on' || state === 'signed-out'
        ? (reads?.lastWatched ?? null)
        : null,
    logo: generateTmdbImageUrl(CONNECTION_PROVIDERS[id].logoPath, 'w154'),
    name: service.name,
    note: unavailable ? service.copy.unavailable : null,
    notThisShow,
    pill: pill?.tone === 'warning' ? null : pill,
    profile:
      facts && profileTitle !== null
        ? { line: profileLine(facts), title: profileTitle }
        : null,
    reconnect:
      state !== 'signed-out'
        ? null
        : extensionOnly
          ? service.copy.syncFailed['signed-out']
          : app.reconnect,
    // The open entries, as the web's "N to review": overflow is told, never listed
    review: summary?.unresolvedCount ?? 0,
    scope: asks
      ? scopeOf(service.name, summary, service.copy.everything)
      : null,
    // While there's a Connect to press
    signIn: state === 'none' || relink ? signIn : null,
    state,
    status: {
      ...statusWords(service, state, facts, stopped, firstRunning),
      dot: passDot(look, {
        need: state === 'signed-out',
        running: isSyncing(sync),
      }),
      strong: state === 'on' && !stopped,
    },
    steps: state === 'none' && !extensionOnly ? [...app.steps] : [],
    surface: appSurface(look),
    sync: line && {
      counts: line.counts.map(({ count, key, words }) => ({
        count,
        key,
        words,
      })),
      last:
        facts?.lastSyncedAt == null
          ? null
          : { at: facts.lastSyncedAt, prefix: 'Last sync ', style: 'at' },
      // Never "No sync has run yet." beside a last sync: the run's record is gone
      lead: sync === null && facts?.lastSyncedAt != null ? null : line.lead,
      running: sync && isSyncing(sync) ? sync.requestedAt : null,
      series,
      since:
        firstSince === undefined
          ? null
          : {
              at: firstSince,
              // As How far back worded the choice; a day is the app's to word
              line:
                firstSince === null
                  ? sinceLine(
                      { kind: 'everything' },
                      null,
                      summary?.total ?? null,
                      service.copy.everything,
                    )
                  : SINCE_LINES.since,
              title: HOW_FAR_BACK,
            },
      title: SYNC_TITLE,
    },
    syncNow: syncNow ? SYNC_NOW : null,
    week: state === 'on' ? (reads?.week ?? null) : null,
  };
};

/**
 * The stack (`walletOf`): the linked services in the page's order, so links
 * of no known time stack as the web's do, and Plex while linked
 */
export const walletAnswer = (
  order: ReadonlyArray<ConnectionService>,
  linked: ReadonlyMap<ConnectionService, ConnectionSummary>,
  plex: WebhookStatus | null,
): AppConnectedApps['wallet'] => {
  const wallet = walletOf(
    order.flatMap((id) => {
      const summary = linked.get(id);
      return summary ? [[id, summary] as const] : [];
    }),
    plex?.connected ? plex : null,
  );
  return { front: wallet.front, order: [...wallet.order] };
};

/** The page's answer, from the member's services and their links */
export function connectionsAnswer(
  /** The member's services (Your services), in their order */
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  summaries: ReadonlyArray<ConnectionSummary>,
  /** Plex's status, for its card and the Settings line; null when it didn't answer */
  plex: WebhookStatus | null,
  /** The viewer's role: who may Sync now is `canSyncNow`'s call */
  role?: string,
  /** Each linked pass's reads, and Plex's (`loadLinkedReads`, `loadPlexReads`) */
  reads: Readonly<{
    passes: Readonly<Partial<Record<ConnectionService, PassReads | null>>>;
    plex: PassReads | null;
  }> = { passes: {}, plex: null },
  /** Each service's remembered Not this series titles (the link list's) */
  notThisShow: Readonly<Partial<Record<ConnectionService, number>>> = {},
): AppConnectedApps {
  const linked = new Map(summaries.map((one) => [one.service, one]));
  const statuses: ServiceStatuses = Object.fromEntries(
    CONNECTION_SERVICES.map((id) => [id, factsOf(linked.get(id))]),
  );
  const { more, order } = serviceOrder(statuses, providers);
  const opens = appNeedingYou(statuses);
  const summary = connectedAppsSummary(plex, statuses);
  const moment = connectedAppsMoment(summary, plex);
  return {
    cards: order.map((id) =>
      cardOf(id, linked.get(id), role, reads.passes[id], notThisShow[id]),
    ),
    groups: GROUPS,
    howItWorks: HOW_IT_WORKS_APP,
    lede: CONNECTIONS_LEDE,
    more,
    opens: opens === '' || opens === 'plex' ? null : opens,
    plex: plex && plexCardAnswer(plex, reads.plex),
    summary: connectedAppsText(summary),
    summaryAt: moment && { ...moment, style: 'time-first' },
    wallet: walletAnswer(order, linked, plex),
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
