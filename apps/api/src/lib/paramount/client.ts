import * as v from 'valibot';

import {
  type Answer,
  ask,
  failureOf,
  getJson,
  parseJson,
  readFailure,
} from '@/lib/connections/http';
import type { CookieJar } from '@/lib/connections/jar';
import type { ReadFailure } from '@/lib/connections/reader';

/**
 * Paramount+'s website, read as its pages do, with the session cookies of
 * www.paramountplus.com (host-only): no token. The older pages' lists answer
 * XHRs; app-shell's GraphQL serves the show records and the Chromecast
 * receiver's the play dates.
 *
 * The site runs bot protection (PerimeterX, Akamai). Its block is an edge's
 * word, the same for every member and gone later: busy, never signed out.
 */

export const LABEL = 'PARAMOUNT+ SYNC';

export const SITE = 'paramountplus.com';
const ORIGIN = 'https://www.paramountplus.com';

/** The older pages' lists answer calls that carry these */
const LIST_HEADERS = {
  accept: 'application/json, text/plain, */*',
  referer: `${ORIGIN}/home/`,
  'x-requested-with': 'XMLHttpRequest',
};

export type GraphApp = 'app-shell' | 'chromecast-receiver';

/** Each app's own `request-source`; the receiver's is a Cast device's */
const SOURCE_OF: Readonly<Record<GraphApp, string>> = {
  'app-shell': 'web',
  'chromecast-receiver': 'chromecast-receiver',
};

/**
 * PerimeterX's block (its XHR JSON, its captcha page) or Akamai's denial:
 * PerimeterX may challenge reads from a server's address
 */
const isBotCheck = (text: string) =>
  /"blockScript"|px-captcha|_pxAppId|captcha\.px-cdn|Reference #\d|Access Denied/.test(
    text,
  );

/**
 * The one failure a bot check reads as, compared by identity: it answers
 * every title alike, so no single title's lookup is blamed for it
 */
export const BOT_CHECK: ReadFailure = Object.freeze(readFailure('unavailable'));

const botCheck = (): ReadFailure => {
  console.warn(`[${LABEL}] refused by a bot check: tried again later`);
  return BOT_CHECK;
};

/** A body that isn't the JSON asked for: a bot check, or a changed page */
const notJson = (text: string): ReadFailure =>
  isBotCheck(text) ? botCheck() : readFailure('changed');

const TITLE = /<title[^>]*>([^<]{0,120})<\/title>/i;

/** Where a list lives, without its ids or tokens */
const listName = (path: string) =>
  path
    .split('/xhr/')[0]
    ?.replace(/\/collections\/(?!configItems)[^/]+\//, '/collections/…/')
    .replace(/\/configItems\/.*/, '/configItems')
    .replace(/\/$/, '') ?? path;

/**
 * A list that answered a page instead of its JSON (a region's or a VPN
 * notice) says which list and the page's title, never its body
 */
const notJsonAt =
  (path: string) =>
  (text: string): ReadFailure => {
    if (isBotCheck(text)) {
      return botCheck();
    }
    const title = TITLE.exec(text)?.[1]?.trim() || 'no title';
    console.error(
      `[${LABEL}] ${listName(path)} answered a page, not JSON (200): ${title}`,
    );
    return readFailure('changed');
  };

/**
 * A refusal. Only the profile answer says whether the session is signed in
 * (`signedOutOn` there); a list or a query refused says nothing of it
 */
const refusalOf = (
  answer: Answer,
  signedOutOn: ReadonlyArray<number> = [],
): ReadFailure =>
  isBotCheck(answer.text)
    ? botCheck()
    : failureOf(answer, { label: LABEL, signedOutOn });

const isSignInPath = (url: URL) => /\/account\/sign/i.test(url.pathname);

/** Where the site sends whoever may not read a listing (`/gb/collections/…`) */
const isRegionPath = (url: URL) =>
  url.origin === ORIGIN && /^\/[a-z]{2}\/collections\//.test(url.pathname);

/**
 * Never followed. A listing sent to its region's path, right after the
 * profile answered as signed in, is a member without a subscription: theirs
 * to renew, so no alarm, and the next night asks again. Anywhere else is a
 * changed page, and the log says where (the path, never its query).
 */
const listRedirect =
  (path: string, isProfile: boolean) =>
  (location: URL): ReadFailure => {
    if (isProfile && isSignInPath(location)) {
      return readFailure('signed-out');
    }
    const line = `[${LABEL}] ${listName(path)} redirected to ${listName(location.pathname)}`;
    if (!isProfile && isRegionPath(location)) {
      console.warn(`${line}: no subscription`);
      return readFailure('no-subscription');
    }
    console.error(line);
    return readFailure('changed');
  };

/** A list (JSON over XHR) on the site, with the session */
export const getList = (
  jar: CookieJar,
  path: string,
  /** Only the profile answer speaks for the session */
  isProfile = false,
): Promise<Readonly<{ body: unknown; ok: true }> | ReadFailure> =>
  getJson(`${ORIGIN}${path}`, LIST_HEADERS, {
    jar,
    notJson: notJsonAt(path),
    redirect: listRedirect(path, isProfile),
    refused: (answer) => refusalOf(answer, isProfile ? [401] : []),
  });

/**
 * Any `errors` or an answer without `data` is `changed`: the receiver is a TV
 * app's, which can change without notice, and half an answer must never read as
 * no history.
 */
export const postGraph = async (
  jar: CookieJar,
  app: GraphApp,
  body: Readonly<{
    operationName: string;
    query: string;
    variables: Readonly<Record<string, string>>;
  }>,
): Promise<
  Readonly<{ data: Readonly<Record<string, unknown>>; ok: true }> | ReadFailure
> => {
  // A read, though a POST: asking again (`ask`) changes nothing
  const answer = await ask(
    `${ORIGIN}/api/tn/${app}/graphql/`,
    {
      body: JSON.stringify(body),
      headers: {
        accept: 'application/json',
        'apollo-require-preflight': 'true',
        'content-type': 'application/json',
        origin: ORIGIN,
        referer: `${ORIGIN}/home/`,
        'request-source': SOURCE_OF[app],
      },
      method: 'POST',
      // Never followed: the jar goes to the site's own endpoint only
      redirect: 'manual',
    },
    { jar },
  );
  if (!answer) {
    return readFailure('unavailable');
  }
  if (answer.status < 200 || answer.status >= 300) {
    if (answer.status === 400 && !isBotCheck(answer.text)) {
      const parsed = parseJson(answer.text);
      const rejected = v.safeParse(GraphErrorSchema, parsed);
      if (rejected.success) {
        const codes = [
          ...new Set(
            rejected.output.errors
              .map((error) => error.extensions?.code)
              .filter((code): code is string => typeof code === 'string'),
          ),
        ];
        const detail = codes.length > 0 ? ` (${codes.join(', ')})` : '';
        console.error(`[${LABEL}] ${app} rejected the query (400)${detail}`);
        return readFailure('changed');
      }
    }
    return refusalOf(answer);
  }
  const parsed = parseJson(answer.text);
  if (parsed === undefined) {
    return notJson(answer.text);
  }
  const graph = v.safeParse(GraphAnswerSchema, parsed);
  if (!graph.success || (graph.output.errors?.length ?? 0) > 0) {
    console.error(`[${LABEL}] ${app} answered with errors or no data`);
    return readFailure('changed');
  }
  return { data: graph.output.data, ok: true };
};

const GraphAnswerSchema = v.object({
  data: v.record(v.string(), v.unknown()),
  errors: v.optional(v.nullable(v.array(v.unknown()))),
});

const GraphErrorSchema = v.object({
  errors: v.pipe(
    v.array(
      v.object({
        extensions: v.nullish(
          v.object({
            code: v.nullish(v.string()),
          }),
        ),
      }),
    ),
    v.minLength(1),
  ),
});

const ProfileSchema = v.object({
  locale: v.optional(v.string()),
  name: v.optional(v.string()),
  profileType: v.optional(v.string()),
  userId: v.pipe(v.number(), v.integer()),
});

const UserSchema = v.object({
  activeProfile: v.optional(v.nullable(v.unknown())),
  profiles: v.optional(v.array(v.unknown())),
  success: v.literal(true),
});

export type ParamountProfile = Readonly<{
  /** Not an adult's (or unread): may list fewer titles than the market */
  kids: boolean;
  locale: string | null;
  name: string | null;
  /** `activeProfile.userId`: whose records the show query answers for */
  userId: string;
}>;

/**
 * The active profile. Signed out, the answer is a success with no profiles
 * and no active one (verified anonymously); anything else without an
 * active profile is a changed answer.
 */
export const readProfile = async (
  jar: CookieJar,
): Promise<(ParamountProfile & Readonly<{ ok: true }>) | ReadFailure> => {
  const read = await getList(jar, '/user-profile/xhr/user/?fetch=false', true);
  if (!read.ok) {
    return read;
  }
  const user = v.safeParse(UserSchema, read.body);
  if (!user.success) {
    return readFailure('changed');
  }
  const { activeProfile, profiles = [] } = user.output;
  if (activeProfile == null) {
    return profiles.length === 0
      ? readFailure('signed-out')
      : readFailure('changed');
  }
  const profile = v.safeParse(ProfileSchema, activeProfile);
  if (!profile.success) {
    return readFailure('changed');
  }
  const { locale, name, profileType, userId } = profile.output;
  if (!profileType) {
    // Every member unread would list the market on their own: worth seeing
    console.warn(`[${LABEL}] profile type unread: not listing for the market`);
  }
  return {
    kids: profileType !== 'ADULT',
    locale: locale ?? null,
    name: name ?? null,
    ok: true,
    userId: String(userId),
  };
};
