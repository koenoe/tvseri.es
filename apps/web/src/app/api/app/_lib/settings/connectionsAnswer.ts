import 'server-only';

import {
  type AppConnectedApps,
  type AppConnectionCard,
  type AppConnectionLinkReply,
  type AppLinkCode,
  CONNECTION_SERVICES,
  CONNECTION_SIGN_IN,
  type ConnectionLinkReply,
  type ConnectionService,
  type ConnectionSummary,
  type LinkCode,
} from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS, generateTmdbImageUrl } from '@tvseri.es/utils';

import {
  connectedAppsSummary,
  connectedAppsText,
  type ServiceStatuses,
} from '@/app/(site)/settings/_lib/connectedAppsLine';
import { appNeedingYou } from '@/app/(site)/settings/connected-apps/_lib/appNeedingYou';
import { serviceCardPill } from '@/lib/connections/cardPill';
import { serviceOrder } from '@/lib/connections/serviceOrder';
import {
  serviceStateFrom,
  serviceStatusText,
} from '@/lib/connections/serviceState';
import { connectedService } from '@/lib/connections/services';
import { appService } from '@/lib/connections/services/app';
import { syncStopped } from '@/lib/connections/syncState';
import { linkFailureText } from '@/lib/extension/extension';

/**
 * Connected apps for the native app: the web page's rules (`ServiceCards`,
 * each `ServicePanel`), decided here and handed over worded. Read from the
 * API's one list of the viewer's links (`GET /me/connections`), not a status
 * per service: the closed cards need nothing more.
 */

const LEDE = 'Your streaming services mark episodes watched here.';

/** A request that got no answer, the sign-in's and the page's alike */
const UNREACHABLE =
  'Couldn’t reach tvseri.es. Check your connection and try again.';

const WORDS: AppConnectedApps['words'] = {
  disconnect: {
    confirm: 'Disconnect',
    label: 'Disconnect',
    message:
      'Your synced episodes stay. The sync stops until you connect again.',
  },
  more: 'More you can connect',
  unreachable: UNREACHABLE,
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
): AppConnectionCard => {
  const service = connectedService(id);
  const { app, colours } = appService(id);
  const facts = factsOf(summary);
  const state = stateOf(facts);
  const stopped = syncStopped(facts?.sync ?? null);
  const pill = serviceCardPill(state, facts?.sync ?? null);
  const profileName = summary?.profileName ?? null;
  const { profileTitle } = service.copy;
  return {
    colours,
    connect:
      state === 'none'
        ? 'Connect'
        : state === 'signed-out'
          ? 'Connect again'
          : null,
    id,
    logo: generateTmdbImageUrl(CONNECTION_PROVIDERS[id].logoPath, 'w154'),
    name: service.name,
    // `unavailable` is a browser's alone: the app connects every service
    pill:
      pill && pill.tone !== 'unavailable' ? { ...pill, tone: pill.tone } : null,
    profile:
      profileTitle && profileName
        ? { name: profileName, title: profileTitle }
        : null,
    reconnect: state === 'signed-out' ? app.reconnect : null,
    state,
    status: {
      // `on`'s words end where the last sync's moment goes
      at: state === 'on' ? (facts?.lastSyncedAt ?? null) : null,
      strong: state === 'on' && !stopped,
      text: serviceStatusText(service, state, profileName, stopped),
    },
    steps: state === 'none' ? [...app.steps] : [],
  };
};

/** The page's answer, from the member's services and their links */
export function connectionsAnswer(
  /** The member's services (Your services), in their order */
  providers: ReadonlyArray<Readonly<{ id: number; name: string }>>,
  summaries: ReadonlyArray<ConnectionSummary>,
): AppConnectedApps {
  const linked = new Map(summaries.map((one) => [one.service, one]));
  const statuses: ServiceStatuses = Object.fromEntries(
    CONNECTION_SERVICES.map((id) => [id, factsOf(linked.get(id))]),
  );
  const { more, order } = serviceOrder(statuses, providers);
  const opens = appNeedingYou(statuses);
  const summary = connectedAppsSummary(null, statuses);
  return {
    cards: order.map((id) => cardOf(id, linked.get(id))),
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
export type AppSignIn = AppLinkCode['signIn'];

/**
 * A service's sign-in in the app; null for one it can't read yet (a
 * storage sign-in, Disney+), which no route mints a code for or links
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
      done: 'Done',
      hint:
        copy.profileTitle !== null
          ? `Sign in to ${name} and switch to your profile, then press Done.`
          : `Sign in to ${name}, then press Done.`,
      linking: `Connecting ${name}…`,
      notSignedIn: `You’re not signed in to ${name} yet. Sign in, then press Done.`,
      title: `Connect ${name}`,
      unreachable: UNREACHABLE,
    },
  };
}

/** A minted code with the sign-in it is for */
export const linkCodeAnswer = (
  { code, expiresAt }: LinkCode,
  signIn: AppSignIn,
): AppLinkCode => ({ code, expiresAt, signIn });

type Refusal = Extract<ConnectionLinkReply, Readonly<{ ok: false }>>['reason'];

/** A code that can't link again: Try again mints a new one */
const SPENT: ReadonlySet<Refusal> = new Set(['bad-code']);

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
    reason === 'bad-code'
      ? 'That took too long. Press Done to try again.'
      : reason === 'signed-out'
        ? `${name} didn’t accept this sign-in. Finish signing in on ${site}, then press Done.`
        : linkFailureText({ name, site })[reason];
  return { notice, ok: false, profile: null, spent: SPENT.has(reason) };
}
