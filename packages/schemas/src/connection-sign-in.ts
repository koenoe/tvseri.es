import {
  CONNECTION_SERVICES,
  type ConnectionService,
} from './connection-service';

/**
 * A sign-in a service keeps in its site's own storage, not in cookies
 * (Disney+): read from a page on its origin, and renewed there, as its web
 * app renews it. The server can't renew it (Disney's token service refuses
 * data centres), so only the access token a read hands over ever leaves the
 * page: the refresh token stays where the site keeps it.
 */
export type ConnectionStorageSignIn = Readonly<{
  /** The client id the site keys its storage by (the renewal's `x-bamsdk-client-id`) */
  clientId: string;
  /** Where the sign-in lives: the read runs on a page of this origin alone */
  origin: string;
  /**
   * The renewal, from inside the page: Disney's public client key (it names
   * the app, not the viewer: no secret), the headers its page sends and the
   * token service it asks. The client the API reads as (a test holds them
   * alike, `apps/api/src/lib/disney/client.ts`).
   */
  renewal: Readonly<{
    clientKey: string;
    headers: Readonly<Record<string, string>>;
    url: string;
  }>;
}>;

/**
 * How a client that holds the member's sign-in finds the session to hand
 * over. The extension keeps its own copy of this table (`apps/extension/
 * services.js`: it has no build step), and the native app reads it from the
 * server with the link code it mints (`GET …/link-code`'s `signIn`), so a
 * service is added here once.
 */
export type ConnectionSignIn = Readonly<{
  /**
   * The session's cookies sit on this domain or a subdomain of it (HBO Max's
   * on its sign-in API, `api.hbomax.com`; Paramount+'s host-only on
   * `www.paramountplus.com`). Absent for a service whose sign-in is in its
   * site's storage.
   */
  cookieDomain?: string;
  /** The cookie whose presence means signed in; the server's read decides the rest */
  sessionCookie?: string;
  /** Where the member signs in, as the copy names it */
  site: string;
  /** A sign-in kept in the site's storage (Disney+) */
  storage?: ConnectionStorageSignIn;
  /** The page a client opens for the member to sign in on */
  url: string;
}>;

/** Read with a link code: a client never needs its own copy of the table */
export const CONNECTION_SIGN_IN: Readonly<
  Record<ConnectionService, ConnectionSignIn>
> = {
  appletv: {
    cookieDomain: 'tv.apple.com',
    sessionCookie: 'media-user-token',
    site: 'tv.apple.com',
    url: 'https://tv.apple.com/',
  },
  bbc: {
    cookieDomain: 'bbc.co.uk',
    sessionCookie: 'ckns_id',
    site: 'bbc.co.uk/iplayer',
    url: 'https://www.bbc.co.uk/iplayer',
  },
  disney: {
    site: 'disneyplus.com',
    storage: {
      clientId: 'disney-svod-3d9324fc',
      origin: 'https://www.disneyplus.com',
      renewal: {
        clientKey:
          'ZGlzbmV5JmJyb3dzZXImMS4wLjA.Cu56AgSfBTDag5NiRA81oLHkDZfu5L3CKadnefEAY84',
        headers: {
          'x-application-version': 'b911b2b2',
          'x-bamsdk-client-id': 'disney-svod-3d9324fc',
          'x-bamsdk-platform': 'javascript/macosx/chrome',
          'x-bamsdk-platform-id': 'browser',
          'x-bamsdk-version': 'b911b2b2-disneyplus-nsx',
          'x-disney-identity-client-id': 'DTCI-DISNEYPLUS.WEB',
          'x-dss-edge-accept': 'vnd.dss.edge+json; version=2',
        },
        url: 'https://disney.api.edge.bamgrid.com/graph/v1/device/graphql',
      },
    },
    url: 'https://www.disneyplus.com/home',
  },
  hbomax: {
    cookieDomain: 'api.hbomax.com',
    sessionCookie: 'st',
    site: 'hbomax.com',
    url: 'https://www.hbomax.com/',
  },
  netflix: {
    cookieDomain: 'netflix.com',
    sessionCookie: 'NetflixId',
    site: 'netflix.com',
    url: 'https://www.netflix.com/',
  },
  paramount: {
    cookieDomain: 'www.paramountplus.com',
    sessionCookie: 'CBS_COM',
    site: 'paramountplus.com',
    url: 'https://www.paramountplus.com/',
  },
  prime: {
    cookieDomain: 'primevideo.com',
    sessionCookie: 'session-token',
    site: 'primevideo.com',
    url: 'https://www.primevideo.com/',
  },
};

/** Every service a client reads from cookies (the rest from their storage) */
export const COOKIE_SIGN_IN_SERVICES: ReadonlyArray<ConnectionService> =
  CONNECTION_SERVICES.filter(
    (service) => CONNECTION_SIGN_IN[service].cookieDomain !== undefined,
  );

/**
 * Whether a cookie is one the service's session may sit on: its domain, or a
 * subdomain of it (as Chrome's `cookies.getAll({ domain })` reads them), so a
 * client only ever hands over those, whatever else its web view collected on
 * the way (an Apple ID, an Amazon account).
 */
export const isSignInCookie = (
  service: ConnectionService,
  cookie: Readonly<{ domain: string }>,
): boolean => {
  const root = CONNECTION_SIGN_IN[service].cookieDomain;
  if (root === undefined) {
    return false;
  }
  const domain = cookie.domain.replace(/^\./, '').toLowerCase();
  return domain === root.toLowerCase() || domain.endsWith(`.${root}`);
};
