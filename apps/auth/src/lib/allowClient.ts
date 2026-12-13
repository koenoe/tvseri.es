import { isLocalHttp } from '@tvseri.es/constants';

type Settings = Readonly<{
  /** The stage's base domain (infra/dns.ts), e.g. `tvseri.es` */
  domain: string;
  /** Production never takes a local callback */
  production: boolean;
}>;

type Client = Readonly<{
  /** The callback's host: this subdomain of the stage's domain */
  subdomain: string;
  path: string;
  /**
   * An app on a device: its callback is caught by the system's sign-in
   * sheet, so the pages' ways out end the sheet instead of opening the site,
   * and it never takes a local callback
   */
  native: boolean;
  /**
   * A native app's bundle id: the audience of the Apple identity tokens its
   * own Sign in with Apple button gets (`lib/apple/nativeProvider.ts`)
   */
  bundleId?: string;
}>;

/**
 * Every client and what differs between them: the one table the redirect
 * rule and the pages' ways out read. Every client may sign in with every
 * provider the issuer has.
 */
const CLIENTS = {
  dashboard: {
    native: false,
    path: '/',
    subdomain: 'dashboard',
  },
  ios: {
    // TVS_BUNDLE_ID in apps/ios/Config/Shared.xcconfig
    bundleId: 'es.tvseri.app',
    native: true,
    path: '/sign-in/ios',
    subdomain: 'www',
  },
  website: {
    native: false,
    path: '/api/auth/callback',
    subdomain: 'www',
  },
} as const satisfies Record<string, Client>;

export type ClientId = keyof typeof CLIENTS;

/** A known client by its id; inherited names (`toString`) are none */
export const clientOf = (id: string | null | undefined): Client | undefined =>
  id && Object.hasOwn(CLIENTS, id) ? CLIENTS[id as ClientId] : undefined;

/** The clients and where each may send the user back, per stage domain */
export const clientsFor = (
  domain: string,
): Readonly<Record<string, Readonly<{ host: string; path: string }>>> =>
  Object.fromEntries(
    Object.entries(CLIENTS).map(([id, { path, subdomain }]) => [
      id,
      { host: `${subdomain}.${domain}`, path },
    ]),
  );

/**
 * OpenAuth's `allow` callback for a stage: known clients, their exact
 * redirect URIs (https on the client's own host and path, no query, hash or
 * userinfo; `http://localhost` or `127.0.0.1` only outside production), and
 * and only the authorization code flow with S256 PKCE (every client sends
 * it).
 * The patched issuer runs this before it stores the redirect URI, so a
 * rejected request gets a 400 instead of a redirect.
 */
export const createAllowClient = ({ domain, production }: Settings) => {
  const clients = clientsFor(domain);

  const isAllowedRedirect = (clientID: string, redirectURI: string) => {
    const client = Object.hasOwn(clients, clientID)
      ? clients[clientID]
      : undefined;
    if (!client || !URL.canParse(redirectURI)) {
      return false;
    }

    const url = new URL(redirectURI);
    const isOwnHost = url.protocol === 'https:' && url.host === client.host;
    // `sst dev` runs the apps locally; never in production, and never for
    // an app on a device, whose sheet only catches its https callback
    const isLocalHost =
      !production && !clientOf(clientID)?.native && isLocalHttp(url);

    return (
      (isOwnHost || isLocalHost) &&
      url.pathname === client.path &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password
    );
  };

  return async (
    {
      clientID,
      redirectURI,
    }: Readonly<{ clientID: string; redirectURI: string }>,
    req: Request,
  ): Promise<boolean> => {
    const params = new URL(req.url).searchParams;

    return (
      params.get('response_type') === 'code' &&
      params.get('code_challenge_method') === 'S256' &&
      !!params.get('code_challenge') &&
      isAllowedRedirect(clientID, redirectURI)
    );
  };
};
