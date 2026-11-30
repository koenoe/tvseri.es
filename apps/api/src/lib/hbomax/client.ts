import { randomUUID } from 'node:crypto';
import type { ConnectionCookie } from '@tvseri.es/schemas';
import * as v from 'valibot';

import {
  type Answer,
  ask,
  failureOf,
  parseJson,
  readFailure,
} from '@/lib/connections/http';
import { jarHeader, renewedCookie } from '@/lib/connections/jar';
import {
  type OpenFailure,
  openFailure,
  type ReadFailure,
} from '@/lib/connections/reader';

/**
 * HBO Max's bolt API, read the way its web app does. The browser's session
 * cookie (`st`) is swapped once for the account's bearer, a 10-year token
 * that needs no cookies. Every host but the first comes from the routing
 * bootstrap, never hard-coded: a wrong market answers the markers with an
 * empty list. Each read carries `x-wbd-session-state`, which `/users/me`
 * issues; it lives as long as the session object, never stored. A session
 * cookie (`st`) on any answer after the swap renews the bearer when it is
 * the same member's, signed in.
 */

export const LABEL = 'HBO MAX SYNC';

const SITE = 'hbomax.com';
const SESSION_COOKIE = 'st';
const DEFAULT_HOST = 'https://default.any-any.prd.api.hbomax.com';

/** Only the shape matters (research): these are the web app's own */
const clientHeaders = (deviceId: string) => ({
  origin: 'https://www.hbomax.com',
  referer: 'https://www.hbomax.com/',
  'x-device-info': `hbomax/22.1.0 (desktop/desktop; macOS/10.15.7; ${deviceId}/${deviceId})`,
  'x-disco-client': 'WEB:10.15.7:hbomax:22.1.0',
  'x-disco-params': 'realm=bolt,bid=beam,features=ar',
});

const STATE_HEADER = 'x-wbd-session-state';

export type HboHosts = Readonly<{
  /** `/content`: the catalogue and naming */
  content: string;
  markers: string;
  /** `/users/me` */
  users: string;
}>;

export type HboSession = {
  /** Renewed when an answer sets a new session cookie */
  bearer: string;
  readonly deviceId: string;
  readonly hosts: HboHosts;
  /** The catalogue's key: the home market, and the country the API reads from */
  readonly market: string;
  /** Renewed when an answer carries a new one */
  state: string | null;
};

export type HboMe = Readonly<{
  /** The profile selected server-side: the token holds none */
  profileId: string;
  territory: string | null;
}>;

/**
 * What the service's answers say, besides a plain refusal. Its only word on
 * the session is a 400 `invalid.token` (verified: never a 401 or 403), so
 * any other refusal is an edge or the app, the same for every member.
 */
const refusalOf = (answer: Answer): ReadFailure | 'no-context' => {
  if (answer.status === 400 && answer.text.includes('invalid.token')) {
    return readFailure('signed-out');
  }
  if (answer.text.includes('missing required request context')) {
    return 'no-context';
  }
  // AWS's addresses may read as a VPN; the spike's open question
  if (/access\.denied|geoblock/i.test(answer.text)) {
    console.warn(`[${LABEL}] refused as out of region or a VPN`);
    return readFailure('read-failed');
  }
  return failureOf(answer, { label: LABEL, signedOutOn: [] });
};

type Got = Readonly<{ body: unknown; ok: true; status: number }>;

const gotOf = (answer: Answer | null): Got | ReadFailure | 'no-context' => {
  if (!answer) {
    return readFailure('unavailable');
  }
  if (answer.status < 200 || answer.status >= 300) {
    return refusalOf(answer);
  }
  // The markers' "none of these was played"
  if (answer.status === 204 || answer.text === '') {
    return { body: undefined, ok: true, status: answer.status };
  }
  const body = parseJson(answer.text);
  return body === undefined
    ? readFailure('changed')
    : { body, ok: true, status: answer.status };
};

const ClaimsSchema = v.object({
  anonymous: v.boolean(),
  sub: v.pipe(v.string(), v.minLength(1)),
});

/** A bearer's claims, decoded only: the service checks the signature */
const claimsOf = (token: string) => {
  const [, payload, ...rest] = token.split('.');
  if (!payload || rest.length !== 1) {
    return null;
  }
  const parsed = v.safeParse(
    ClaimsSchema,
    parseJson(Buffer.from(payload, 'base64url').toString('utf8')),
  );
  return parsed.success ? parsed.output : null;
};

/**
 * The bearer an answer's `Set-Cookie` renews, or the one it was. Only the
 * same member's signed-in token is taken: an anonymous one (an edge or a
 * cookieless mint sets those too) would read every history as empty.
 */
const renewedBearer = (lines: ReadonlyArray<string>, bearer: string) => {
  const renewed = renewedCookie(lines, SESSION_COOKIE);
  if (!renewed || renewed === bearer) {
    return bearer;
  }
  const next = claimsOf(renewed);
  return next?.anonymous === false && next.sub === claimsOf(bearer)?.sub
    ? renewed
    : bearer;
};

const sendTo = async (
  url: string,
  headers: Readonly<Record<string, string>>,
  method: 'GET' | 'POST' = 'GET',
  onSetCookie?: (lines: ReadonlyArray<string>) => void,
): Promise<Got | ReadFailure | 'no-context'> =>
  gotOf(
    await ask(
      url,
      {
        headers: { accept: 'application/json', ...headers },
        method,
        redirect: 'manual',
      },
      { onSetCookie },
    ),
  );

const settled = <T extends object>(read: T | 'no-context'): T | ReadFailure =>
  read === 'no-context' ? readFailure('read-failed') : read;

const TokenSchema = v.object({
  data: v.object({ attributes: v.object({ token: v.string() }) }),
});

/** The session cookie for the account's bearer (a signed-out jar gets an anonymous one) */
export const mintBearer = async (
  cookies: ReadonlyArray<ConnectionCookie>,
): Promise<Readonly<{ bearer: string; ok: true }> | ReadFailure> => {
  if (!cookies.some(({ name }) => name === SESSION_COOKIE)) {
    return readFailure('signed-out');
  }
  const read = settled(
    await sendTo(`${DEFAULT_HOST}/v2_token?realm=bolt`, {
      ...clientHeaders(randomUUID()),
      cookie: jarHeader(cookies, SITE),
    }),
  );
  if (!read.ok) {
    return read;
  }
  const parsed = v.safeParse(TokenSchema, read.body);
  return parsed.success && parsed.output.data.attributes.token
    ? { bearer: parsed.output.data.attributes.token, ok: true }
    : readFailure('changed');
};

/** A single host label: `emea`, `prd`, `beam` */
const Label = v.pipe(v.string(), v.regex(/^[a-z0-9]{1,16}$/));

const RoutingSchema = v.object({
  routing: v.object({
    // The bearer follows these hosts: HBO Max's own domain only
    domain: v.pipe(v.string(), v.regex(/^(?:[a-z0-9-]+\.)*hbomax\.com$/)),
    env: Label,
    homeMarket: Label,
    tenant: v.optional(Label, 'beam'),
  }),
});

const MeSchema = v.object({
  data: v.object({
    attributes: v.object({
      anonymous: v.optional(v.boolean()),
      currentLocationTerritory: v.optional(v.nullable(v.string())),
      selectedProfileId: v.optional(v.nullable(v.string())),
    }),
  }),
});

const stateOf = async (
  session: HboSession,
  url: string,
): Promise<Got | ReadFailure | 'no-context'> => {
  const answer = await ask(
    url,
    {
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${session.bearer}`,
        ...clientHeaders(session.deviceId),
        ...(session.state && { [STATE_HEADER]: session.state }),
      },
      redirect: 'manual',
    },
    {
      onSetCookie: (lines) => {
        session.bearer = renewedBearer(lines, session.bearer);
      },
    },
  );
  // Adopt any state an answer brings: the app echoes the latest
  const state = answer?.headers.get(STATE_HEADER);
  if (state) {
    session.state = state;
  }
  return gotOf(answer);
};

/**
 * `/users/me` without a state, which issues a fresh one. Signed in means
 * not anonymous and a profile selected: an anonymous bearer's reads answer
 * as no history, so nothing is read without this.
 */
const readMe = async (
  session: HboSession,
): Promise<Readonly<{ me: HboMe; ok: true }> | ReadFailure> => {
  session.state = null;
  const read = settled(
    await stateOf(session, `${session.hosts.users}/users/me`),
  );
  if (!read.ok) {
    return read;
  }
  const parsed = v.safeParse(MeSchema, read.body);
  if (!parsed.success || !session.state) {
    return readFailure('changed');
  }
  const { anonymous, currentLocationTerritory, selectedProfileId } =
    parsed.output.data.attributes;
  if (anonymous === true) {
    return readFailure('signed-out');
  }
  if (!selectedProfileId) {
    return readFailure('changed');
  }
  return {
    me: {
      profileId: selectedProfileId,
      territory: currentLocationTerritory ?? null,
    },
    ok: true,
  };
};

const TERRITORY = /^[A-Za-z]{2}$/;

/**
 * Routes the bearer and proves it signed in: the bootstrap's hosts, then a
 * fresh session state from `/users/me`
 */
export const openHbo = async (
  stored: string,
): Promise<
  Readonly<{ me: HboMe; ok: true; session: HboSession }> | OpenFailure
> => {
  const deviceId = randomUUID();
  // No session to renew yet: the bootstrap's renewal is carried into it
  let bearer = stored;
  const boot = settled(
    await sendTo(
      `${DEFAULT_HOST}/session-context/headwaiter/v1/bootstrap`,
      {
        authorization: `Bearer ${bearer}`,
        ...clientHeaders(deviceId),
        'content-type': 'application/json',
      },
      'POST',
      (lines) => {
        bearer = renewedBearer(lines, bearer);
      },
    ),
  );
  if (!boot.ok) {
    return openFailure(boot, stored, bearer);
  }
  const routed = v.safeParse(RoutingSchema, boot.body);
  if (!routed.success) {
    return openFailure(readFailure('changed'), stored, bearer);
  }
  const { domain, env, homeMarket, tenant } = routed.output.routing;
  const hosts: HboHosts = {
    content: `https://default.any-${homeMarket}.${env}.${domain}`,
    markers: `https://busy.any-${homeMarket}.${env}.${domain}`,
    users: `https://default.${tenant}-${homeMarket}.${env}.${domain}`,
  };
  const session: HboSession = {
    bearer,
    deviceId,
    hosts,
    market: homeMarket,
    state: null,
  };
  const read = await readMe(session);
  if (!read.ok) {
    return openFailure(read, stored, session.bearer);
  }
  const { territory } = read.me;
  return {
    me: read.me,
    ok: true,
    session: {
      ...session,
      market:
        territory && TERRITORY.test(territory)
          ? `${homeMarket}-${territory.toLowerCase()}`
          : homeMarket,
      state: session.state,
    },
  };
};

/**
 * A read with the session's state. A state the service no longer takes is
 * replaced once (`/users/me` issues another), then the read fails.
 */
export const getHbo = async (
  session: HboSession,
  url: string,
): Promise<Got | ReadFailure> => {
  const first = await stateOf(session, url);
  if (first !== 'no-context') {
    return first;
  }
  const renewed = await readMe(session);
  if (!renewed.ok) {
    return renewed;
  }
  return settled(await stateOf(session, url));
};

const ProfilesSchema = v.object({
  data: v.array(
    v.object({
      attributes: v.object({
        ageRestricted: v.optional(v.boolean()),
        profileName: v.optional(v.string()),
      }),
      id: v.string(),
    }),
  ),
});

type HboProfile = Readonly<{
  /** A kids profile: its listing holds fewer titles than the market's */
  ageRestricted: boolean;
  name: string | null;
}>;

/** The profile as the profiles list has it; null when it can't be read */
export const readProfile = async (
  session: HboSession,
  profileId: string,
): Promise<HboProfile | null> => {
  const read = await getHbo(
    session,
    `${session.hosts.users}/users/me/profiles`,
  );
  if (!read.ok) {
    return null;
  }
  const parsed = v.safeParse(ProfilesSchema, read.body);
  const profile = parsed.success
    ? parsed.output.data.find(({ id }) => id === profileId)
    : undefined;
  return profile
    ? {
        ageRestricted: profile.attributes.ageRestricted === true,
        name: profile.attributes.profileName ?? null,
      }
    : null;
};
