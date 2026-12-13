import type { ConnectionService } from './connection-service';
import {
  CONNECTION_SIGN_IN,
  type ConnectionSignIn,
} from './connection-sign-in';

/**
 * Reading a sign-in a service keeps in its site's own storage (Disney+) from
 * a page on its origin, as the native app runs it: the extension's
 * `renewDisneySignIn` (`apps/extension/background.js`), which keeps its own
 * copy because it has no build step (a test in the web holds the two alike,
 * word for word). The server hands it over with the link code
 * (`AppLinkCodeSchema.signIn.storage.read`), so the app carries nothing of
 * any one service: a read that changes needs no app release.
 *
 * A client runs `script` as the body of an async function, `arguments` bound
 * by name (how `WKWebView.callAsyncJavaScript` and WebKit's `WebPage.
 * callJavaScript` take a body; never an `arguments` object). It answers a
 * JSON string: `{ access: { accessToken, country, kids, profileId } }`, or
 * `{ reason }`, one of the app schema's `failed` keys.
 */
export type ConnectionStorageRead = Readonly<{
  /** What the script takes, each value as JSON */
  arguments: Readonly<Record<string, unknown>>;
  script: string;
}>;

/**
 * `apps/extension/background.js`, `renewDisneySignIn`'s body word for word.
 * Not indented to the module: a template literal keeps every space, and the
 * extension's is the text.
 */
const RENEW_DISNEY_SIGN_IN_BODY = `  const ACCESS = '__bam_sdk_access--';
  const SESSION = '__bam_sdk_session_info--';
  // Long enough for a sync: a token with less left is renewed
  const STORED_LEAST_LEFT_MS = 30 * 60_000;
  const parsed = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null');
    } catch {
      return null;
    }
  };
  // A JWT's payload, null for a token that isn't one
  const payloadOf = (token) => {
    try {
      const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(part));
    } catch {
      return null;
    }
  };
  const issuedAt = (token) => {
    const iat = payloadOf(token)?.iat;
    return typeof iat === 'number' ? iat : 0;
  };
  const signIns = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (key?.startsWith(ACCESS)) {
      const context = parsed(key)?.context;
      const token = context?.refreshToken;
      if (typeof token === 'string') {
        // The site's own access token beside it; the field's name is read
        // off the SDK's habits, unconfirmed: without one, it renews
        const access = context.token ?? context.accessToken;
        signIns.push({
          access: typeof access === 'string' ? access : null,
          suffix: key.slice(ACCESS.length),
          token,
        });
      }
    }
  }
  const own = signIns.filter(({ suffix }) => suffix.startsWith(clientId));
  const chosen = (own.length > 0 ? own : signIns).reduce(
    (best, signIn) =>
      !best || issuedAt(signIn.token) > issuedAt(best.token) ? signIn : best,
    null,
  );
  if (!chosen) {
    return { reason: 'signed-out' };
  }
  // The one stored beside the token; else the client's, else any (as the
  // site may key its session apart from its token)
  const profiles = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (key?.startsWith(SESSION)) {
      const info = parsed(key);
      const id = info?.profile?.id;
      if (typeof id === 'string') {
        profiles.push({ id, info, suffix: key.slice(SESSION.length) });
      }
    }
  }
  const profile =
    profiles.find(({ suffix }) => suffix === chosen.suffix) ??
    profiles.find(({ suffix }) => suffix.startsWith(clientId)) ??
    profiles[0];
  const profileId = profile?.id;
  if (typeof profileId !== 'string') {
    return { reason: 'no-profile' };
  }
  const isCountry = (value) =>
    typeof value === 'string' && /^[A-Z]{2}$/.test(value);
  // The site's own token: only with the session's country and kids flag,
  // so a kids profile's catalogue never passes for the market's
  const storedCountry = profile.info?.location?.countryCode;
  const storedKids = profile.info?.profile?.kidsModeEnabled;
  const storedExp = chosen.access ? payloadOf(chosen.access)?.exp : undefined;
  if (
    typeof storedExp === 'number' &&
    storedExp * 1000 - Date.now() >= STORED_LEAST_LEFT_MS &&
    isCountry(storedCountry) &&
    typeof storedKids === 'boolean'
  ) {
    return {
      access: {
        accessToken: chosen.access,
        country: storedCountry,
        kids: storedKids,
        profileId,
      },
    };
  }
  let answer = null;
  try {
    const response = await fetch(renewal.url, {
      body: JSON.stringify({
        query:
          'mutation refreshToken($input:RefreshTokenInput!){refreshToken(refreshToken:$input){activeSession{sessionId}}}',
        variables: { input: { refreshToken: chosen.token } },
      }),
      headers: {
        accept: 'application/json',
        // The app's key, not a bearer: Disney's own scheme for this call
        authorization: renewal.clientKey,
        'content-type': 'application/json',
        'x-disney-identity-operation': 'refreshToken',
        ...renewal.headers,
      },
      method: 'POST',
      // Well within the link's own wait: a hung renewal fails, not the popup
      signal: AbortSignal.timeout(10_000),
    });
    answer = await response.json();
  } catch {
    return { reason: 'test-read-failed' };
  }
  // Only Disney's refusal of the refresh token is signed out, never a
  // refused app key or version, which no sign-in would fix
  const codes = (Array.isArray(answer?.errors) ? answer.errors : []).flatMap(
    (error) => [error?.code, error?.extensions?.code],
  );
  if (codes.some((code) => /invalid[._]grant/.test(String(code)))) {
    return { reason: 'signed-out' };
  }
  const sdk = answer?.extensions?.sdk;
  const accessToken = sdk?.token?.accessToken;
  if (typeof accessToken !== 'string' || accessToken === '') {
    return { reason: 'test-read-failed' };
  }
  // A renewal that leaves out the country or the kids flag falls back to the
  // stored session's; with neither known, a guessed \`kids: false\` would pass
  // a kids profile's catalogue for the market's, so it's a failed read
  const renewedCountry = sdk.session?.location?.countryCode;
  const renewedKids = sdk.session?.profile?.kidsModeEnabled;
  const country = isCountry(renewedCountry) ? renewedCountry : storedCountry;
  const kids = typeof renewedKids === 'boolean' ? renewedKids : storedKids;
  if (!isCountry(country) || typeof kids !== 'boolean') {
    return { reason: 'test-read-failed' };
  }
  return { access: { accessToken, country, kids, profileId } };`;

/** The read as a page runs it: its inputs handed over by name, its answer as text */
const RENEW_DISNEY_SIGN_IN_SCRIPT = `const renew = async (clientId, renewal) => {
${RENEW_DISNEY_SIGN_IN_BODY}
};
return JSON.stringify(await renew(clientId, renewal));`;

/** The services whose sign-in is read from their storage, and the script that reads each */
const CONNECTION_STORAGE_READS: Readonly<
  Partial<Record<ConnectionService, string>>
> = {
  disney: RENEW_DISNEY_SIGN_IN_SCRIPT,
};

/** The part of `CONNECTION_SIGN_IN` a storage read takes: its client id and its renewal */
const readArguments = (
  storage: NonNullable<ConnectionSignIn['storage']>,
): ConnectionStorageRead['arguments'] => ({
  clientId: storage.clientId,
  renewal: storage.renewal,
});

/**
 * `service`'s storage sign-in as the native app reads it; null for a service
 * whose sign-in is in its cookies.
 */
export const connectionStorageRead = (
  service: ConnectionService,
): ConnectionStorageRead | null => {
  const script = CONNECTION_STORAGE_READS[service];
  const storage = CONNECTION_SIGN_IN[service].storage;
  return script && storage
    ? { arguments: readArguments(storage), script }
    : null;
};
