import { clientOf } from '../lib/allowClient';

/**
 * Which client the sign-in in this browser is for, kept by the pages for
 * drawing only: where their ways out go. The issuer's own authorization
 * cookie is encrypted, so the pages after `/authorize` can't read it. The
 * server's refusals (`allow`, the review code) read the authorization
 * itself, so a forged hint changes only what is drawn.
 */
const CLIENT_HINT_COOKIE = 'tvs_client';

const HINT = new RegExp(`(?:^|;\\s*)${CLIENT_HINT_COOKIE}=([^;]*)`);

/**
 * The hint's Set-Cookie: kept as long as the issuer's authorization (a
 * day) for a client id, cleared without one. Secure on https only, so the
 * local test runs keep it too.
 */
export const hintCookie = (
  clientID: string | undefined,
  req: Request,
): string => {
  const secure = req.url.startsWith('https://') ? '; Secure' : '';
  return `${CLIENT_HINT_COOKIE}=${clientID ?? ''}; Max-Age=${clientID ? 86400 : 0}; Path=/; HttpOnly; SameSite=Lax${secure}`;
};

/** The hinted client id, when it names a known client */
export const clientHint = (req: Request): string | undefined => {
  const id = req.headers.get('cookie')?.match(HINT)?.[1];
  return clientOf(id) ? id : undefined;
};

/** The pages' ways out for one client */
export type Door = Readonly<{
  /** Where the logo goes; none in an app's sign-in sheet */
  home: string | undefined;
  /** An app's sheet: Not now ends the sheet, so the lost page says Not now too */
  native: boolean;
  /** Not now */
  notNow: string;
  /** The lost-state page's Sign in again */
  restart: string;
}>;

/**
 * The website's door unless the hint names a native client. An app's ways
 * out go to its own callback with an OAuth error, which the system's sheet
 * catches and closes: `access_denied` (Not now) or `login_required` (start
 * a fresh sign-in). Opening the site inside the sheet would strand the
 * member there.
 */
export function doorFor(site: string, clientID: string | undefined): Door {
  const client = clientOf(clientID);
  if (!client?.native) {
    return {
      home: site,
      native: false,
      notNow: site,
      restart: `${site}/api/auth/login`,
    };
  }

  const back = (error: string) => {
    const url = new URL(client.path, site);
    url.searchParams.set('error', error);
    return url.toString();
  };
  return {
    home: undefined,
    native: true,
    notNow: back('access_denied'),
    restart: back('login_required'),
  };
}
