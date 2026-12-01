import * as v from 'valibot';

import {
  type Answer,
  ask,
  failureOf,
  parseJson,
  readFailure,
} from '@/lib/connections/http';
import type { ReadFailure } from '@/lib/connections/reader';

/**
 * Disney+'s API, read the way its web app does, with an access token the
 * member's browser minted: Disney's token service refuses every data-centre
 * address (verified 1 Dec 2026, AWS and Azure alike), so the server never
 * refreshes. Its reads (`/explore`, `/v1/public/graphql`) answer AWS.
 */

export const LABEL = 'DISNEY+ SYNC';

const API = 'https://disney.api.edge.bamgrid.com';

/**
 * The web app's own, as its page sends them: the platform is
 * `javascript/<os>/<browser>`, and the sign-in client it names
 * (`identityClientId` in the page's SDK settings) is the one its tokens
 * belong to. The extension renews with the same (apps/extension/services.js; a test checks).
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

const ME_QUERY = 'query me { me { account { activeProfile { id name } } } }';

export type DisneySession = Readonly<{
  accessToken: string;
  /** A kids profile, whose pages list fewer titles than the market's */
  kids: boolean;
  /** The catalogue's key: the country the session reads from */
  market: string;
}>;

/**
 * Never signed out: the server can't tell a refused token from one that ran
 * out, and either way only the member's next Sync now mints another. A 401
 * is the token refused (`expired`, which the link reads as signed out); a
 * 403 is Disney's edge refusing the address (AWS's may read as a data
 * centre or a VPN), which no Sync now would fix.
 */
const refusalOf = (answer: Answer | null): ReadFailure => {
  if (!answer) {
    return readFailure('unavailable');
  }
  if (answer.status === 401) {
    return readFailure('expired');
  }
  return failureOf(answer, { label: LABEL, signedOutOn: [] });
};

/**
 * A refusal that fails the run rather than one title: the token (run out
 * or refused) or an outage. Any other answer from a title's own page skips
 * that title, so one page can't hold the run up for good
 */
export const holdsUpTheRun = (failure: ReadFailure): boolean =>
  failure.reason === 'expired' ||
  failure.reason === 'signed-out' ||
  failure.reason === 'unavailable';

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

/** A market key: an ISO country, or one shared catch-all when none is said */
export const marketOf = (country: string | null | undefined) =>
  country && /^[A-Z]{2}$/.test(country) ? country : 'any';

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
