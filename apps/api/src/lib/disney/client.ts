import * as v from 'valibot';

import {
  type Answer,
  ask,
  failureOf,
  parseJson,
  readFailure,
} from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

import { DISNEY_CLIENT_KEY } from './clientKey';

/**
 * Disney+'s API, read the way its web app does. The stored secret is a
 * refresh token: every open swaps it for a four-hour access token and a new
 * refresh token. The old one keeps working (verified 30 Nov 2026), so the
 * browser and the server never sign each other out; the newest is kept
 * anyway, so the stored one is never the oldest alive.
 */

export const LABEL = 'DISNEY+ SYNC';

const API = 'https://disney.api.edge.bamgrid.com';

/**
 * The web app's own, as its page sends them: the platform is
 * `javascript/<os>/<browser>`, and the sign-in client it names
 * (`identityClientId` in the page's SDK settings) is the one its refresh
 * tokens belong to. Without it the refresh is `token.service.unauthorized.client`
 * (seen 1 Dec 2026).
 */
const APP_HEADERS = {
  origin: 'https://www.disneyplus.com',
  referer: 'https://www.disneyplus.com/',
  'x-application-version': 'b911b2b2',
  'x-bamsdk-client-id': 'disney-svod-3d9324fc',
  'x-bamsdk-platform': 'javascript/macosx/chrome',
  'x-bamsdk-platform-id': 'browser',
  'x-bamsdk-version': 'b911b2b2-disneyplus-nsx',
  'x-disney-identity-client-id': 'DTCI-DISNEYPLUS.WEB',
  'x-dss-edge-accept': 'vnd.dss.edge+json; version=2',
};

const REFRESH_QUERY =
  'mutation refreshToken($input:RefreshTokenInput!){refreshToken(refreshToken:$input){activeSession{sessionId}}}';
const ME_QUERY = 'query me { me { account { activeProfile { id name } } } }';

/**
 * A refresh token Disney+ won't take (`token.service.invalid.grant`, as
 * public clients read it; never recorded here). Only this code: a refused
 * app key (`token.service.unauthorized.client`) or a retired app version
 * answers every member alike, and isn't theirs to fix by linking again.
 */
const REFUSED = /invalid[._]grant/;

export type DisneySession = Readonly<{
  accessToken: string;
  /** A kids profile, whose pages list fewer titles than the market's */
  kids: boolean;
  /** The catalogue's key: the country the session reads from */
  market: string;
}>;

/**
 * Never signed out: only the refresh's refusal is Disney's word on the
 * session. A 403 is Disney's edge refusing the address (AWS's may read as a
 * data centre or a VPN): telling every member to reconnect wouldn't help. A
 * 401 refuses the access token this step minted: the next open's refresh
 * says whether the session is gone.
 */
const refusalOf = (answer: Answer | null): ReadFailure => {
  if (!answer || answer.status === 401) {
    return readFailure('unavailable');
  }
  return failureOf(answer, { label: LABEL, signedOutOn: [] });
};

const post = (url: string, headers: Record<string, string>, body: unknown) =>
  ask(url, {
    body: JSON.stringify(body),
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...APP_HEADERS,
      ...headers,
    },
    method: 'POST',
    redirect: 'manual',
  });

// Disney says "nothing" as null as often as by leaving a field out
const RefreshedSchema = v.object({
  extensions: v.object({
    sdk: v.object({
      session: v.nullish(
        v.object({
          location: v.nullish(v.object({ countryCode: v.nullish(v.string()) })),
          // As the site's own session info has it; unverified on this answer
          profile: v.nullish(
            v.object({ kidsModeEnabled: v.nullish(v.boolean()) }),
          ),
        }),
      ),
      token: v.object({
        accessToken: v.pipe(v.string(), v.minLength(1)),
        refreshToken: v.pipe(v.string(), v.minLength(1)),
      }),
    }),
  }),
});

const ErrorsSchema = v.object({
  errors: v.array(
    v.object({
      code: v.optional(v.string()),
      extensions: v.optional(v.object({ code: v.optional(v.string()) })),
    }),
  ),
});

/** An answer's GraphQL error codes; never their messages, which may quote the token */
const errorCodes = (body: unknown): ReadonlyArray<string> => {
  const parsed = v.safeParse(ErrorsSchema, body);
  return parsed.success
    ? parsed.output.errors.flatMap(({ code, extensions }) =>
        [code, extensions?.code].filter((each) => each !== undefined),
      )
    : [];
};

/** Whether an answer's GraphQL errors say the refresh token was refused */
const saysRefused = (body: unknown) =>
  errorCodes(body).some((code) => REFUSED.test(code));

/** A market key: an ISO country, or one shared catch-all when none is said */
const marketOf = (country: string | null | undefined) =>
  country && /^[A-Z]{2}$/.test(country) ? country : 'any';

type Refreshed = Readonly<{
  ok: true;
  /** The newest refresh token: the one to store */
  refreshToken: string;
  session: DisneySession;
}>;

export const refresh = async (
  refreshToken: string,
): Promise<Refreshed | ReadFailure> => {
  const answer = await post(
    `${API}/graph/v1/device/graphql`,
    {
      // The app's key, not a bearer: Disney's own scheme for this call
      authorization: DISNEY_CLIENT_KEY,
      'x-disney-identity-operation': 'refreshToken',
    },
    { query: REFRESH_QUERY, variables: { input: { refreshToken } } },
  );
  if (!answer || answer.status === 403 || answer.status >= 429) {
    return refusalOf(answer);
  }
  const body = parseJson(answer.text);
  if (saysRefused(body)) {
    return readFailure('signed-out');
  }
  if (answer.status !== 200) {
    // The call carries the app's key, not the member's: its 401 is the key
    return readFailure('read-failed');
  }
  const parsed = v.safeParse(RefreshedSchema, body);
  if (!parsed.success) {
    const codes = errorCodes(body);
    const at = v.getDotPath(parsed.issues[0]) ?? 'the top';
    console.error(
      codes.length > 0
        ? `[${LABEL}] the refresh answered with errors: ${codes.join(', ')}`
        : `[${LABEL}] the refresh answered in another shape at ${at}`,
    );
    return readFailure('changed');
  }
  const { session, token } = parsed.output.extensions.sdk;
  return {
    ok: true,
    refreshToken: token.refreshToken,
    session: {
      accessToken: token.accessToken,
      // Unsaid is a grown-up's: the guard then does nothing, never breaks a read
      kids: session?.profile?.kidsModeEnabled === true,
      market: marketOf(session?.location?.countryCode),
    },
  };
};

const bearer = (session: DisneySession) => ({
  authorization: `Bearer ${session.accessToken}`,
});

const MeSchema = v.object({
  data: v.object({
    me: v.object({
      account: v.object({
        activeProfile: v.object({
          id: v.pipe(v.string(), v.minLength(1)),
          name: v.nullish(v.string()),
        }),
      }),
    }),
  }),
});

/** The profile the token reads: tokens are minted per profile */
export const readProfile = async (
  session: DisneySession,
): Promise<
  Readonly<{ id: string; name: string | null; ok: true }> | ReadFailure
> => {
  const answer = await post(`${API}/v1/public/graphql`, bearer(session), {
    query: ME_QUERY,
  });
  if (answer?.status !== 200) {
    return refusalOf(answer);
  }
  const parsed = v.safeParse(MeSchema, parseJson(answer.text));
  if (!parsed.success) {
    return readFailure('changed');
  }
  const { id, name } = parsed.output.data.me.account.activeProfile;
  return { id, name: name?.trim() || null, ok: true };
};

export type Explored =
  | Readonly<{ body: unknown; ok: true }>
  /** A page or season that's gone: one title withdrawn, not the API */
  | Readonly<{ missing: true; ok: true }>
  | ReadFailure;

const explored = (answer: Answer | null): Explored => {
  if (answer?.status === 404) {
    return { missing: true, ok: true };
  }
  if (answer?.status !== 200) {
    return refusalOf(answer);
  }
  const body = parseJson(answer.text);
  return body === undefined ? readFailure('changed') : { body, ok: true };
};

/** `GET /explore/…`; `path` is the part after `/explore/` */
export const exploreGet = async (
  session: DisneySession,
  path: string,
  query: Readonly<Record<string, string>> = {},
): Promise<Explored> => {
  const url = new URL(`${API}/explore/${path}`);
  for (const [name, value] of Object.entries(query)) {
    url.searchParams.set(name, value);
  }
  return explored(
    await ask(url.href, {
      headers: {
        accept: 'application/json',
        ...APP_HEADERS,
        ...bearer(session),
      },
      redirect: 'manual',
    }),
  );
};

export const explorePost = async (
  session: DisneySession,
  path: string,
  body: unknown,
): Promise<Explored> =>
  explored(await post(`${API}/explore/${path}`, bearer(session), body));
