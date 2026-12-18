import 'server-only';

import {
  type AppConnectionCard,
  CONNECTION_SIGN_IN,
  type ConnectionService,
  type ConnectionStatus,
  type ConnectionSummary,
  canSyncNow,
  isManualSync,
} from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, generateTmdbImageUrl } from '@tvseri.es/utils';
import { appSurface, passDot } from '@/lib/connections/appState';
import { serviceCardPill } from '@/lib/connections/cardPill';
import {
  CONNECT_AGAIN,
  connectLabel,
  disconnectWords,
  MANUAL_SYNC_PILL,
  profileLine,
} from '@/lib/connections/cardWords';
import type { PassReads } from '@/lib/connections/passReads';
import {
  broughtInTitle,
  firstSyncSince,
  PASS_WORDS,
  reviewLine,
  syncLead,
} from '@/lib/connections/passWords';
import {
  factsOf,
  passStatusLine,
  serviceLook,
  serviceStateFrom,
} from '@/lib/connections/serviceState';
import { syncLine } from '@/lib/connections/serviceSync';
import { connectedService } from '@/lib/connections/services';
import { appService } from '@/lib/connections/services/app';
import { passColours } from '@/lib/connections/services/lit';
import {
  HOW_FAR_BACK,
  SINCE_LINES,
  sinceDefinitions,
} from '@/lib/connections/syncScope';
import { isSyncing, syncStopped } from '@/lib/connections/syncState';

/**
 * A pass (`passes-spec` §1.1, §5): one service's card, decided here and
 * worded, for the app's answers and the web's page alike. The web adds only
 * what its browser knows (`passView`: the extension, a code waiting).
 */

const SYNC_TITLE = 'Sync';
const SYNC_NOW = 'Sync now';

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
  {
    client = 'app',
    notThisShow = 0,
  }: Readonly<{
    /**
     * `web`: the web's words, which connect through the extension in this
     * browser; what the browser knows (the extension, a code) is `passView`'s
     */
    client?: 'app' | 'web';
    /** Its remembered Not this series titles */
    notThisShow?: number;
  }> = {},
): AppConnectionCard => {
  const web = client === 'web';
  const signIn = web ? null : appSignIn(id);
  const service = web ? connectedService(id) : appWorded(id, signIn !== null);
  const { app, colours } = appService(id);
  const facts = factsOf(summary);
  const state = stateOf(facts);
  const sync = facts?.sync ?? null;
  const stopped = syncStopped(sync);
  // Disney+: the app can't sign in to it. Its card says the extension
  // connects it, as the web's in a browser without the extension; a link
  // the extension made shows as any other, with Disconnect
  const extensionOnly = !web && signIn === null;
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
  // good, read only (a link from before it was kept: its first run's record);
  // none while it is still to be asked
  const howFarBack = firstRunning
    ? sync?.since
    : asks
      ? undefined
      : summary?.firstSince !== undefined
        ? summary.firstSince
        : sync?.since;
  const series = sync?.series ?? null;
  const toReview = summary?.unresolvedCount ?? 0;
  const line = facts
    ? syncLine(
        service,
        sync,
        state === 'signed-out',
        toReview + (sync?.unresolvedOverflow ?? 0),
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
          empty: PASS_WORDS.broughtIn.empty,
          posters: [...(reads?.posters ?? [])],
          title: broughtInTitle(series),
        }
      : null,
    colours: passColours(colours),
    // Only where the app can sign in: no sign-in, no Connect
    connect: extensionOnly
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
        : web
          ? service.copy.reconnect
          : extensionOnly
            ? service.copy.syncFailed['signed-out']
            : app.reconnect,
    // The open entries, as the web's "N to review": overflow is told, never listed
    review: toReview,
    reviewCue:
      state === 'on' && toReview > 0
        ? { button: PASS_WORDS.review, line: reviewLine(toReview) }
        : null,
    scope: asks
      ? scopeOf(service.name, summary, service.copy.everything)
      : null,
    // While there's a Connect to press
    signIn: state === 'none' || relink ? signIn : null,
    state,
    status: {
      ...passStatusLine(service, state, {
        firstRunning,
        lastSyncedAt: facts?.lastSyncedAt ?? null,
        profile: facts?.profileName ?? null,
        stopped,
      }),
      dot: passDot(look, {
        need: state === 'signed-out',
        running: isSyncing(sync),
      }),
      strong: state === 'on' && !stopped,
    },
    steps: state === 'none' && signIn !== null ? [...app.steps] : [],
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
      lead: syncLead(line.lead, sync, facts?.lastSyncedAt),
      running: sync && isSyncing(sync) ? sync.requestedAt : null,
      series,
      since: firstSyncSince(
        { since: howFarBack },
        { everything: service.copy.everything, total: summary?.total ?? null },
      ),
      title: SYNC_TITLE,
    },
    syncNow: syncNow ? SYNC_NOW : null,
    week: state === 'on' ? (reads?.week ?? null) : null,
  };
};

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

/**
 * The web's pass for a service, from its page's status (the app's list
 * reads summaries; a status carries the same facts and more)
 */
export const webCardOf = (
  id: ConnectionService,
  status: ConnectionStatus | null,
  role: string | undefined,
  reads: PassReads | null,
): AppConnectionCard =>
  cardOf(
    id,
    status?.connected && status.status !== null
      ? {
          firstSince: status.firstSince,
          lastSyncedAt: status.lastSyncedAt,
          profileName: status.profileName,
          resumeFrom: status.resumeFrom,
          service: id,
          status: status.status,
          sync: status.sync && { nightly: false, ...status.sync },
          total: status.total,
          unresolvedCount: status.unresolvedCount,
        }
      : undefined,
    role,
    reads,
    { client: 'web' },
  );
