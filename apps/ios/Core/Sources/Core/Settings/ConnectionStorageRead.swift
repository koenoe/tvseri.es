import Foundation

/// A page of the service's site, whose own code runs in it.
@MainActor
public protocol ConnectionPageReading: AnyObject {
    /// Runs `script` in the page as its own code, handing it `arguments`,
    /// and gives what it returned (a string here); throws when it can't run
    /// there (the page left the site).
    func call(_ script: String, arguments: [String: Any]) async throws -> Any?
}

/// Reading a sign-in a service keeps in its site's storage (Disney+).
@MainActor
public enum ConnectionStorageRead {
    public enum Failure: Error, Sendable {
        /// The script ran and gave nothing to read
        case nothingToRead
    }

    /// Reads the sign-in where the page is, renewing it there as the site's
    /// own app does: only the access token it gives leaves the page, with
    /// what the site said of the session and its profile.
    public static func read(
        _ storage: ConnectionLinkCode.Storage,
        in page: any ConnectionPageReading,
    ) async throws -> StorageRead {
        // The renewal as the body reads it, an object: handed over as its
        // JSON text, it has no url or headers, and a read that has to renew
        // (a token nearly spent) asks the service for nothing it can answer
        let answer = try await page.call(ConnectionLinkCode.Storage.renewalScript, arguments: [
            "clientId": storage.clientId,
            "renewal": [
                "clientKey": storage.renewal.clientKey,
                "headers": storage.renewal.headers,
                "url": storage.renewal.url,
            ],
        ])
        guard let json = answer as? String else { throw Failure.nothingToRead }
        return try StorageRead(json: json)
    }
}

extension ConnectionLinkCode.Storage {
    /// For `WebPage.callJavaScript` and `WKWebView.callAsyncJavaScript`, whose
    /// body is an async function taking its arguments by name (never an
    /// `arguments` object): the extension's `renewDisneySignIn` word for
    /// word (a test in the web keeps the two in step), handed its inputs and
    /// returning its answer as JSON.
    public static let renewalScript = """
    const renew = async (clientId, renewal) => {
    \(renewBody)
    };
    return JSON.stringify(await renew(clientId, renewal));
    """

    /// `apps/extension/background.js`, `renewDisneySignIn`'s body
    private static let renewBody = """
      const ACCESS = '__bam_sdk_access--';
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
      // stored session's; with neither known, a guessed `kids: false` would pass
      // a kids profile's catalogue for the market's, so it's a failed read
      const renewedCountry = sdk.session?.location?.countryCode;
      const renewedKids = sdk.session?.profile?.kidsModeEnabled;
      const country = isCountry(renewedCountry) ? renewedCountry : storedCountry;
      const kids = typeof renewedKids === 'boolean' ? renewedKids : storedKids;
      if (!isCountry(country) || typeof kids !== 'boolean') {
        return { reason: 'test-read-failed' };
      }
      return { access: { accessToken, country, kids, profileId } };
    """
}
